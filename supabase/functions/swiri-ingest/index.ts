const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ALLOWED_ORIGINS = (Deno.env.get("SWIRI_ALLOWED_ORIGINS") || "https://onsitelimavirtual.github.io").split(",").map(v => v.trim()).filter(Boolean);
const serviceHeaders = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" };

function reply(data: unknown, status = 200, origin = "") {
  const h = new Headers({ "Content-Type": "application/json", "Cache-Control": "no-store", "Vary": "Origin" });
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    h.set("Access-Control-Allow-Origin", origin);
    h.set("Access-Control-Allow-Headers", "authorization, apikey, content-type, x-client-info");
    h.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  }
  return new Response(JSON.stringify(data), { status, headers: h });
}
async function db(path: string, method = "GET", body?: unknown, prefer = "return=representation") {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { method, headers: { ...serviceHeaders, Prefer: prefer }, body: body === undefined ? undefined : JSON.stringify(body) });
  const raw = await r.text(); let data: any = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  if (!r.ok) throw new Error(typeof data === "object" ? (data.message || data.details || r.statusText) : String(data));
  return data;
}
async function sha256(v: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v));
  return Array.from(new Uint8Array(d)).map(x => x.toString(16).padStart(2,"0")).join("");
}
function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return "swiri_" + Array.from(bytes).map(x => x.toString(16).padStart(2,"0")).join("");
}
async function authUser(req: Request) {
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) throw new Error("Sessão administrativa ausente.");
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON_KEY, Authorization: auth } });
  if (!r.ok) throw new Error("Sessão inválida ou expirada.");
  return await r.json();
}
async function roleFor(workspaceId: string, userId: string) {
  const ws = await db(`swiri_workspaces?select=id,owner_id&id=eq.${encodeURIComponent(workspaceId)}&limit=1`);
  if (!ws?.length) throw new Error("Workspace não encontrado.");
  if (ws[0].owner_id === userId) return "owner";
  const m = await db(`swiri_workspace_members?select=role&workspace_id=eq.${encodeURIComponent(workspaceId)}&user_id=eq.${encodeURIComponent(userId)}&limit=1`);
  if (!m?.length) throw new Error("Acesso negado ao workspace.");
  return String(m[0].role);
}
async function audit(workspaceId: string, actorId: string | null, actorType: string, entityType: string, entityId: string, eventType: string, details: unknown) {
  await db("swiri_audit_events", "POST", { workspace_id: workspaceId, actor_id: actorId, actor_type: actorType, entity_type: entityType, entity_id: entityId, event_type: eventType, details });
}
function contains(actual: any, expected: any): boolean {
  if (expected === null || typeof expected !== "object") return actual === expected;
  if (Array.isArray(expected)) return Array.isArray(actual) && expected.every((v,i)=>contains(actual[i],v));
  if (!actual || typeof actual !== "object" || Array.isArray(actual)) return false;
  return Object.entries(expected).every(([k,v])=>Object.prototype.hasOwnProperty.call(actual,k)&&contains(actual[k],v));
}
async function evaluateEvent(workspaceId: string, event: any) {
  const rules = await db(`swiri_detection_rules?select=id,rule_key,name,event_type,source_pattern,match_conditions,severity,base_score,version&workspace_id=eq.${encodeURIComponent(workspaceId)}&enabled=eq.true&event_type=eq.${encodeURIComponent(event.event_type)}`);
  const assetKey = typeof event.payload?.asset_key === "string" ? event.payload.asset_key : "";
  const assets = assetKey ? await db(`swiri_assets?select=id,criticality,internet_exposed&workspace_id=eq.${encodeURIComponent(workspaceId)}&asset_key=eq.${encodeURIComponent(assetKey)}&limit=1`) : [];
  const asset = assets?.[0] || null;
  let created = 0;
  for (const rule of (rules || [])) {
    if (rule.source_pattern && !String(event.source).toLowerCase().includes(String(rule.source_pattern).toLowerCase())) continue;
    const conditions = rule.match_conditions && typeof rule.match_conditions === "object" ? rule.match_conditions : {};
    if (!contains(event.payload || {}, conditions)) continue;
    const boost = asset ? (({low:0,medium:5,high:12,critical:20} as Record<string,number>)[asset.criticality] || 0) : 0;
    const exposure = asset?.internet_exposed ? 10 : 0;
    const risk = Math.min(100, Number(rule.base_score) + boost + exposure);
    const fingerprint = await sha256(workspaceId+"|"+rule.id+"|"+event.id);
    const row = {
      workspace_id:workspaceId,telemetry_event_id:event.id,rule_id:rule.id,fingerprint,
      title:rule.name,severity:rule.severity,confidence:0.5,
      risk_score:risk,status:"new",
      evidence:{source:event.source,event_type:event.event_type,observed_at:event.observed_at,rule_key:rule.rule_key,rule_version:rule.version,asset_id:asset?.id||null,asset_criticality:asset?.criticality||null,internet_exposed:asset?.internet_exposed||false,confidence_status:"uncalibrated",confidence_note:"Placeholder neutro 0.5; não é probabilidade nem confiança estatística validada.",risk_score_method:"rule_base_score_plus_asset_context_v1"}
    };
    const inserted = await db("swiri_detections?on_conflict=workspace_id,fingerprint","POST",row,"resolution=ignore-duplicates,return=representation");
    if (inserted?.length) created++;
  }
  return {evaluated_rules:(rules||[]).length,detections_created:created};
}

async function refreshBehaviorProfile(workspaceId:string,event:any){
  const p=event?.payload||{};
  const actor=String(p.actor||p.user_id||p.username||p.email||p.service_account||"").trim();
  if(!actor)return {status:"unattributed",baseline_status:"warming",reason:"Evento sem identificador de ator; excluído da baseline comportamental."};
  const response=await fetch(`${SUPABASE_URL}/rest/v1/rpc/swiri_refresh_behavior_profile`,{
    method:"POST",headers:serviceHeaders,
    body:JSON.stringify({p_workspace_id:workspaceId,p_source:String(event.source||""),p_event_type:String(event.event_type||""),p_actor:actor})
  });
  const raw=await response.text();let data:any=null;try{data=raw?JSON.parse(raw):null;}catch{data=raw;}
  if(!response.ok)throw new Error(typeof data==="object"?(data?.message||"Falha ao atualizar baseline"):String(data));
  return data;
}

const validText = (v: unknown, max = 240) => typeof v === "string" && v.trim().length > 0 && v.trim().length <= max;

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") || "";
  if (req.method === "OPTIONS") {
    if (origin && !ALLOWED_ORIGINS.includes(origin)) return reply({ ok:false, error:"Origem não autorizada." },403);
    return reply({ ok:true },200,origin);
  }
  if (origin && !ALLOWED_ORIGINS.includes(origin)) return reply({ ok:false, error:"Origem não autorizada." },403);
  if (!["GET","POST"].includes(req.method)) return reply({ok:false,error:"Método não permitido."},405,origin);
  if (req.method === "GET" && new URL(req.url).pathname.endsWith("/health")) return reply({ok:true,service:"swiri-ingest",status:"operational"},200,origin);
  if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY) return reply({ok:false,error:"Backend sem configuração."},503,origin);

  const url = new URL(req.url);
  const route = url.pathname.split("/").filter(Boolean).pop() || "";
  try {
    if (req.method !== "POST") return reply({ok:false,error:"Rota não encontrada."},404,origin);
    const raw = await req.text();
    if (new TextEncoder().encode(raw).byteLength > 262144) return reply({ok:false,error:"Corpo excede 256 KB."},413,origin);
    let body: any = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch { return reply({ok:false,error:"JSON inválido."},400,origin); }

    if (route === "provision") {
      const user = await authUser(req);
      const { workspace_id, integration_id } = body;
      if (!validText(workspace_id,64) || !validText(integration_id,64)) return reply({ok:false,error:"workspace_id e integration_id são obrigatórios."},400,origin);
      const role = await roleFor(workspace_id,user.id);
      if (!["owner","admin"].includes(role)) return reply({ok:false,error:"Somente owner/admin pode gerar credencial de integração."},403,origin);
      const rows = await db(`swiri_integrations?select=id,workspace_id,provider,display_name,status&id=eq.${encodeURIComponent(integration_id)}&workspace_id=eq.${encodeURIComponent(workspace_id)}&limit=1`);
      if (!rows?.length) return reply({ok:false,error:"Integração não encontrada neste workspace."},404,origin);
      await db(`swiri_integration_credentials?workspace_id=eq.${encodeURIComponent(workspace_id)}&integration_id=eq.${encodeURIComponent(integration_id)}&revoked_at=is.null`,"PATCH",{revoked_at:new Date().toISOString()});
      const token = randomToken();
      const tokenHash = await sha256(token);
      const created = await db("swiri_integration_credentials","POST",{
        workspace_id,integration_id,token_hash:tokenHash,token_prefix:token.slice(0,14),created_by:user.id
      });
      const credential = created?.[0];
      if (!credential) throw new Error("Não foi possível criar a credencial.");
      await db(`swiri_integrations?id=eq.${encodeURIComponent(integration_id)}&workspace_id=eq.${encodeURIComponent(workspace_id)}`,"PATCH",{
        status:"active",credential_secret_ref:"credential:"+credential.id,last_error_code:null,last_error_at:null
      });
      await audit(workspace_id,user.id,"user","integration",integration_id,"integration.credential_issued",{provider:rows[0].provider,credential_id:credential.id,token_prefix:credential.token_prefix});
      return reply({ok:true,credential:{id:credential.id,token,token_prefix:credential.token_prefix,ingest_url:SUPABASE_URL+"/functions/v1/swiri-ingest/event",issued_once:true},warning:"Copie o token agora. Ele não será exibido novamente; o banco armazena somente o hash."},201,origin);
    }

    if (route === "revoke") {
      const user = await authUser(req);
      const { workspace_id, credential_id } = body;
      if (!validText(workspace_id,64) || !validText(credential_id,64)) return reply({ok:false,error:"workspace_id e credential_id são obrigatórios."},400,origin);
      const role = await roleFor(workspace_id,user.id);
      if (!["owner","admin"].includes(role)) return reply({ok:false,error:"Somente owner/admin pode revogar credenciais."},403,origin);
      const rows = await db(`swiri_integration_credentials?select=id,integration_id,token_prefix&id=eq.${encodeURIComponent(credential_id)}&workspace_id=eq.${encodeURIComponent(workspace_id)}&revoked_at=is.null&limit=1`);
      if (!rows?.length) return reply({ok:false,error:"Credencial ativa não encontrada."},404,origin);
      await db(`swiri_integration_credentials?id=eq.${encodeURIComponent(credential_id)}&workspace_id=eq.${encodeURIComponent(workspace_id)}`,"PATCH",{revoked_at:new Date().toISOString()});
      await db(`swiri_integrations?id=eq.${encodeURIComponent(rows[0].integration_id)}&workspace_id=eq.${encodeURIComponent(workspace_id)}`,"PATCH",{status:"disabled",credential_secret_ref:null});
      await audit(workspace_id,user.id,"user","integration",rows[0].integration_id,"integration.credential_revoked",{credential_id,token_prefix:rows[0].token_prefix});
      return reply({ok:true,note:"Credencial revogada."},200,origin);
    }

    if (route === "results") {
      const auth = req.headers.get("Authorization") || "";
      const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
      if (!token.startsWith("swiri_") || token.length < 40) return reply({ok:false,error:"Credencial de integração ausente ou inválida."},401,origin);
      const tokenHash = await sha256(token);
      const matches = await db(`swiri_integration_credentials?select=id,workspace_id,integration_id,revoked_at&token_hash=eq.${encodeURIComponent(tokenHash)}&revoked_at=is.null&limit=1`);
      if (!matches?.length) return reply({ok:false,error:"Credencial inválida ou revogada."},401,origin);
      const credential = matches[0];
      const integrations = await db(`swiri_integrations?select=id,status,workspace_id&id=eq.${encodeURIComponent(credential.integration_id)}&workspace_id=eq.${encodeURIComponent(credential.workspace_id)}&limit=1`);
      if (!integrations?.length || integrations[0].status !== "active") return reply({ok:false,error:"Integração desativada."},403,origin);
      const url = new URL(req.url);
      const limitRaw = Number(url.searchParams.get("limit") || 30);
      const limit = Number.isFinite(limitRaw) ? Math.max(1,Math.min(50,Math.floor(limitRaw))) : 30;
      const wid = encodeURIComponent(credential.workspace_id);
      const [detections, behavior, incidents, actions] = await Promise.all([
        db(`swiri_detections?select=id,title,severity,confidence,risk_score,status,first_seen_at,last_seen_at,occurrence_count,created_at&workspace_id=eq.${wid}&order=created_at.desc&limit=${limit}`),
        db(`swiri_behavior_observations?select=id,actor_key,feature_vector,anomaly_score,reasons,observed_at&workspace_id=eq.${wid}&order=observed_at.desc&limit=${limit}`),
        db(`swiri_incidents?select=id,external_ref,title,source,severity,status,confidence,detected_at,resolved_at,created_at&workspace_id=eq.${wid}&order=detected_at.desc&limit=${limit}`),
        db(`swiri_actions?select=id,incident_id,title,rationale,action_type,risk,reversible,confidence,status,execution_mode,review_note,reviewed_at,created_at&workspace_id=eq.${wid}&order=created_at.desc&limit=${limit}`)
      ]);
      await audit(credential.workspace_id,null,"integration","integration",credential.integration_id,"integration.results_read",{detections:(detections||[]).length,behavior_observations:(behavior||[]).length,incidents:(incidents||[]).length,recommendations:(actions||[]).length});
      return reply({ok:true,read_only:true,workspace_id:credential.workspace_id,generated_at:new Date().toISOString(),limits:{per_collection:limit},results:{detections:detections||[],behavior_observations:behavior||[],incidents:incidents||[],recommendations:actions||[]},note:"Consulta somente leitura. Dados limitados ao workspace vinculado à credencial. Recomendações não são executadas."},200,origin);
    }

    if (route === "event") {
      const auth = req.headers.get("Authorization") || "";
      const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
      if (!token.startsWith("swiri_") || token.length < 40) return reply({ok:false,error:"Credencial de integração ausente ou inválida."},401,origin);
      const tokenHash = await sha256(token);
      const matches = await db(`swiri_integration_credentials?select=id,workspace_id,integration_id,revoked_at&token_hash=eq.${encodeURIComponent(tokenHash)}&revoked_at=is.null&limit=1`);
      if (!matches?.length) return reply({ok:false,error:"Credencial inválida ou revogada."},401,origin);
      const credential = matches[0];
      const quota = await db("rpc/swiri_ingest_consume_quota","POST",{p_credential_id:credential.id,p_limit:60});
      if (quota !== true) return reply({ok:false,error:"Limite de ingestão excedido. Aguarde um minuto."},429,origin);
      const integrations = await db(`swiri_integrations?select=id,provider,status,workspace_id&id=eq.${encodeURIComponent(credential.integration_id)}&workspace_id=eq.${encodeURIComponent(credential.workspace_id)}&limit=1`);
      if (!integrations?.length || integrations[0].status !== "active") return reply({ok:false,error:"Integração desativada."},403,origin);
      let event_type: string;
      let severity: "low" | "medium" | "high" | "critical";
      let payload: Record<string, unknown>;
      let observed: Date;
      let external_event_id: string | null;
      const input = body;
      if (!validText(input.event_type,160)) return reply({ok:false,error:"event_type obrigatório."},400,origin);
      if (!["low","medium","high","critical"].includes(String(input.severity ?? "low"))) return reply({ok:false,error:"severity inválida."},400,origin);
      if (!input.payload || typeof input.payload !== "object" || Array.isArray(input.payload)) return reply({ok:false,error:"payload deve ser um objeto JSON."},400,origin);
      if (input.external_event_id !== null && input.external_event_id !== undefined && !validText(input.external_event_id,200)) return reply({ok:false,error:"external_event_id inválido."},400,origin);
      event_type = input.event_type.trim();
      severity = input.severity ?? "low";
      payload = input.payload;
      observed = input.observed_at ? new Date(input.observed_at) : new Date();
      external_event_id = input.external_event_id ?? null;
      if (Number.isNaN(observed.getTime()) || observed.getTime() > Date.now() + 300000 || observed.getTime() < Date.now() - 90*86400000) return reply({ok:false,error:"observed_at fora da janela aceita (90 dias; tolerância futura de 5 min)."},400,origin);
      const eventSource = integrations[0].provider;
      const inserted = await db("swiri_telemetry_events?on_conflict=workspace_id,source,external_event_id","POST",{
        workspace_id:credential.workspace_id,source:eventSource,event_type,severity,
        payload,observed_at:observed.toISOString(),external_event_id,ingested_by:null
      },"resolution=ignore-duplicates,return=representation");
      await db(`swiri_integration_credentials?id=eq.${encodeURIComponent(credential.id)}`,"PATCH",{last_used_at:new Date().toISOString()});
      await db(`swiri_integrations?id=eq.${encodeURIComponent(credential.integration_id)}`,"PATCH",{last_seen_at:new Date().toISOString()});
      if (!inserted?.length) return reply({ok:true,accepted:true,duplicate:true,note:"Evento duplicado ignorado por external_event_id."},200,origin);
      const analysis = await evaluateEvent(credential.workspace_id, inserted[0]);
      let behaviorBaseline:any=null;try{behaviorBaseline=await refreshBehaviorProfile(credential.workspace_id,inserted[0]);}catch(e){behaviorBaseline={status:"refresh_failed",message:e instanceof Error?e.message:"Falha ao atualizar baseline"};}
      let sourceDetectionCreated = false;
      const isSwiriCollector = integrations[0].provider === "swiri-collector";
      if (isSwiriCollector && analysis.detections_created === 0) {
        const assetKey = typeof payload.asset_key === "string" ? payload.asset_key : "";
        const assets = assetKey ? await db(`swiri_assets?select=id,criticality,internet_exposed&workspace_id=eq.${encodeURIComponent(credential.workspace_id)}&asset_key=eq.${encodeURIComponent(assetKey)}&limit=1`) : [];
        const asset = assets?.[0] || null;
        const baseScore = ({low:25,medium:45,high:70,critical:85} as Record<string,number>)[severity];
        const assetBoost = asset ? (({low:0,medium:5,high:12,critical:20} as Record<string,number>)[asset.criticality] || 0) : 0;
        const exposureBoost = asset?.internet_exposed ? 10 : 0;
        const riskScore = Math.min(100,baseScore+assetBoost+exposureBoost);
        const fingerprint = await sha256(credential.workspace_id+"|swiri-collector|"+inserted[0].id);
        const fallback = await db("swiri_detections?on_conflict=workspace_id,fingerprint","POST",{
          workspace_id:credential.workspace_id,telemetry_event_id:inserted[0].id,rule_id:null,fingerprint,
          title:"SWIRI Collector: "+String(event_type).slice(0,180),
          severity,confidence:0.5,risk_score:riskScore,status:"new",
          evidence:{source:"swiri-collector",event_type,observed_at:inserted[0].observed_at,asset_id:asset?.id||null,asset_criticality:asset?.criticality||null,internet_exposed:asset?.internet_exposed||false,scoring_method:"swiri-collector-severity-baseline-v1",confidence_note:"Valor neutro não calibrado; não representa probabilidade."}
        },"resolution=ignore-duplicates,return=representation");
        sourceDetectionCreated = Boolean(fallback?.length);
      }
      return reply({ok:true,accepted:true,duplicate:false,event_id:inserted[0].id,workspace_id:credential.workspace_id,...analysis,behavior_baseline:behaviorBaseline,source_detection_created:sourceDetectionCreated,note:isSwiriCollector?"Evento do SWIRI Collector recebido, persistido e priorizado por score determinístico; nenhuma ação externa foi executada.":"Telemetria recebida, persistida e avaliada pelas regras ativas."},201,origin);
    }
    return reply({ok:false,error:"Rota não encontrada."},404,origin);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Erro interno.";
    const status = /Sessão/i.test(msg) ? 401 : /Acesso negado|Somente/i.test(msg) ? 403 : 400;
    return reply({ok:false,error:msg},status,origin);
  }
});
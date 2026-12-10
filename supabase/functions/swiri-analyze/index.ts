const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ALLOWED_ORIGINS = (Deno.env.get("SWIRI_ALLOWED_ORIGINS") || "https://onsitelimavirtual.github.io").split(",").map(v => v.trim()).filter(Boolean);

function reply(data: unknown, status = 200, origin = "") {
  const h = new Headers({ "Content-Type": "application/json", "Cache-Control": "no-store", "Vary": "Origin" });
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    h.set("Access-Control-Allow-Origin", origin);
    h.set("Access-Control-Allow-Headers", "authorization, apikey, content-type, x-client-info");
    h.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  }
  return new Response(JSON.stringify(data), { status, headers: h });
}
function contains(actual: any, expected: any): boolean {
  if (expected === null || typeof expected !== "object") return actual === expected;
  if (Array.isArray(expected)) return Array.isArray(actual) && expected.every((v, i) => contains(actual[i], v));
  if (!actual || typeof actual !== "object" || Array.isArray(actual)) return false;
  return Object.entries(expected).every(([k, v]) => Object.prototype.hasOwnProperty.call(actual, k) && contains(actual[k], v));
}
async function authUser(req: Request) {
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) throw new Error("Sessão ausente.");
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON_KEY, Authorization: auth } });
  if (!r.ok) throw new Error("Sessão inválida ou expirada.");
  return await r.json();
}
const serviceHeaders = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" };
async function db(path: string, method = "GET", body?: unknown, prefer = "return=representation") {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { method, headers: { ...serviceHeaders, Prefer: prefer }, body: body === undefined ? undefined : JSON.stringify(body) });
  const raw = await r.text();
  let data: any = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  if (!r.ok) throw new Error(typeof data === "object" ? (data.message || data.details || r.statusText) : String(data));
  return data;
}
async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map(x => x.toString(16).padStart(2, "0")).join("");
}
async function workspaceRole(workspaceId: string, userId: string) {
  const ws = await db(`swiri_workspaces?select=id,owner_id&id=eq.${encodeURIComponent(workspaceId)}&limit=1`);
  if (!ws?.length) return null;
  if (ws[0].owner_id === userId) return "owner";
  const m = await db(`swiri_workspace_members?select=role&workspace_id=eq.${encodeURIComponent(workspaceId)}&user_id=eq.${encodeURIComponent(userId)}&limit=1`);
  return m?.[0]?.role || null;
}


function negateFixture(expected:any):any{
 if(Array.isArray(expected))return expected.length?["__swiri_negative_fixture__"]:["__swiri_negative_fixture__"];
 if(expected&&typeof expected==="object"){
  const out={...expected};const key=Object.keys(out)[0];
  if(key===undefined)return {__swiri_negative_fixture__:true};
  out[key]=negateFixture(out[key]);return out;
 }
 return "__swiri_negative_fixture__";
}
async function validateRuleSet(workspaceId:string){
 const since=new Date(Date.now()-7*86400000).toISOString();
 const [rules,events]=await Promise.all([
  db("swiri_detection_rules?select=id,rule_key,name,event_type,source_pattern,match_conditions,severity,base_score,enabled,version&workspace_id=eq."+encodeURIComponent(workspaceId)+"&enabled=eq.true&limit=500"),
  db("swiri_telemetry_events?select=id,source,event_type,payload,observed_at&workspace_id=eq."+encodeURIComponent(workspaceId)+"&observed_at=gte."+encodeURIComponent(since)+"&order=observed_at.desc&limit=500")
 ]);
 const selfTests=[
  {name:"igualdade simples positiva",actual:{risk_indicator:"suspicious"},expected:{risk_indicator:"suspicious"},want:true},
  {name:"igualdade simples negativa",actual:{risk_indicator:"benign"},expected:{risk_indicator:"suspicious"},want:false},
  {name:"objeto aninhado positivo",actual:{security:{state:"alert",active:true}},expected:{security:{state:"alert"}},want:true},
  {name:"objeto aninhado negativo",actual:{security:{state:"ok",active:true}},expected:{security:{state:"alert"}},want:false},
  {name:"array exato positivo",actual:{tags:["security","alert"]},expected:{tags:["security","alert"]},want:true},
  {name:"campo ausente negativo",actual:{action:"push"},expected:{event_name:"delete"},want:false}
 ].map(t=>({name:t.name,passed:contains(t.actual,t.expected)===t.want}));
 const ruleResults=(rules||[]).map((rule:any)=>{
  const valid=typeof rule.event_type==="string"&&rule.event_type.length>0&&["low","medium","high","critical"].includes(rule.severity)&&Number.isFinite(Number(rule.base_score))&&Number(rule.base_score)>=0&&Number(rule.base_score)<=100&&rule.match_conditions&&typeof rule.match_conditions==="object"&&!Array.isArray(rule.match_conditions);
  const fixture=rule.match_conditions&&typeof rule.match_conditions==="object"?rule.match_conditions:{};
  const positive=contains(fixture,fixture);
  const negative=contains(negateFixture(fixture),fixture);
  const candidates=(events||[]).filter((event:any)=>event.event_type===rule.event_type&&(!rule.source_pattern||String(event.source||"").toLowerCase().includes(String(rule.source_pattern).toLowerCase())));
  const matched=candidates.filter((event:any)=>contains(event.payload||{},fixture));
  return {rule_key:rule.rule_key,event_type:rule.event_type,source_pattern:rule.source_pattern||null,valid_definition:valid,positive_fixture_passed:positive,negative_fixture_passed:!negative,sample_events:candidates.length,matched_events:matched.length,version:rule.version,coverage_status:candidates.length===0?"no_sample":matched.length===0?"no_match_in_sample":"matched"};
 });
 const grouped=new Map<string,{source:string,event_type:string,count:number,matched:number}>();
 for(const event of events||[]){
  const key=String(event.source)+"|"+String(event.event_type);
  if(!grouped.has(key))grouped.set(key,{source:String(event.source),event_type:String(event.event_type),count:0,matched:0});
  const g=grouped.get(key)!;g.count++;
  const applicable=(rules||[]).filter((rule:any)=>rule.event_type===event.event_type&&(!rule.source_pattern||String(event.source||"").toLowerCase().includes(String(rule.source_pattern).toLowerCase())));
  if(applicable.some((rule:any)=>contains(event.payload||{},rule.match_conditions||{})))g.matched++;
 }
 const invalid=ruleResults.filter((x:any)=>!x.valid_definition||!x.positive_fixture_passed||!x.negative_fixture_passed);
 const syntheticPassed=selfTests.filter(x=>x.passed).length;
 return {engine:"SWIRI rule validation 1.0",mode:"read_only_dry_run",window_days:7,event_sample_limit:500,events_sampled:(events||[]).length,rules_enabled:(rules||[]).length,synthetic_tests:{total:selfTests.length,passed:syntheticPassed,failed:selfTests.length-syntheticPassed,details:selfTests},invalid_rules:invalid.length,rule_results:ruleResults,event_groups:[...grouped.values()],events_without_matching_rule:[...grouped.values()].filter(x=>x.matched===0),rules_without_sample:ruleResults.filter((x:any)=>x.sample_events===0).map((x:any)=>x.rule_key),rules_with_sample_but_no_match:ruleResults.filter((x:any)=>x.sample_events>0&&x.matched_events===0).map((x:any)=>x.rule_key),interpretation:"Dry-run não cria detecções, incidentes ou ações. Fixtures validam o comparador; eventos reais medem cobertura observada, não comprovam capacidade de detectar ameaças ainda não recebidas.",passed:invalid.length===0&&syntheticPassed===selfTests.length};
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") || "";
  if (req.method === "OPTIONS") {
    if (origin && !ALLOWED_ORIGINS.includes(origin)) return reply({ ok: false, error: "Origem não autorizada." }, 403);
    return reply({ ok: true }, 200, origin);
  }
  if (origin && !ALLOWED_ORIGINS.includes(origin)) return reply({ ok: false, error: "Origem não autorizada." }, 403);
  if (req.method !== "POST") return reply({ ok: false, error: "Método não permitido." }, 405, origin);
  if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY) return reply({ ok: false, error: "Backend sem configuração." }, 503, origin);
  try {
    const user = await authUser(req);
    const raw = await req.text();
    if (raw.length > 65536) return reply({ ok: false, error: "Corpo excede 64 KB." }, 413, origin);
    let body: any;
    try { body = raw ? JSON.parse(raw) : {}; } catch { return reply({ ok: false, error: "JSON inválido." }, 400, origin); }
    const workspaceId = String(body.workspace_id || "");
    const action = String(body.action || "analyze_event");
    const eventId = String(body.event_id || "");
    if (!workspaceId || !["analyze_event","validate_rules"].includes(action)) return reply({ ok: false, error: "workspace_id ou ação inválida." }, 400, origin);
    const role = await workspaceRole(workspaceId, user.id);
    if (!role) return reply({ ok: false, error: "Acesso negado ao workspace." }, 403, origin);
    if (!["owner","admin","analyst"].includes(String(role))) return reply({ ok: false, error: "Perfil sem permissão para executar análise." }, 403, origin);
    if(action==="validate_rules"){
      const validation=await validateRuleSet(workspaceId);
      return reply({ok:true,validation},200,origin);
    }
    if(!eventId)return reply({ok:false,error:"event_id obrigatório."},400,origin);
    const events = await db(`swiri_telemetry_events?select=id,workspace_id,source,event_type,severity,payload,observed_at&id=eq.${encodeURIComponent(eventId)}&workspace_id=eq.${encodeURIComponent(workspaceId)}&limit=1`);
    if (!events?.length) return reply({ ok: false, error: "Evento não encontrado neste workspace." }, 404, origin);
    const event = events[0];
    const rules = await db(`swiri_detection_rules?select=id,rule_key,name,event_type,source_pattern,match_conditions,severity,base_score,version&workspace_id=eq.${encodeURIComponent(workspaceId)}&enabled=eq.true&event_type=eq.${encodeURIComponent(event.event_type)}`);
    const assetKey = typeof event.payload?.asset_key === "string" ? event.payload.asset_key : "";
    const assets = assetKey ? await db(`swiri_assets?select=id,criticality,internet_exposed,asset_key&workspace_id=eq.${encodeURIComponent(workspaceId)}&asset_key=eq.${encodeURIComponent(assetKey)}&limit=1`) : [];
    const asset = assets?.[0] || null;
    const created = [];
    for (const rule of (rules || [])) {
      if (rule.source_pattern && !String(event.source).toLowerCase().includes(String(rule.source_pattern).toLowerCase())) continue;
      const conditions = rule.match_conditions && typeof rule.match_conditions === "object" ? rule.match_conditions : {};
      if (!contains(event.payload || {}, conditions)) continue;
      const assetBoost = asset ? ({ low: 0, medium: 5, high: 12, critical: 20 } as Record<string, number>)[asset.criticality] || 0 : 0;
      const exposureBoost = asset?.internet_exposed ? 10 : 0;
      const riskScore = Math.min(100, Math.max(0, Number(rule.base_score) + assetBoost + exposureBoost));
      const fingerprint = await sha256(`${workspaceId}|${rule.id}|${event.id}`);
      const row = {
        workspace_id: workspaceId, telemetry_event_id: event.id, rule_id: rule.id, fingerprint,
        title: rule.name, severity: rule.severity, confidence: 0.5,
        risk_score: riskScore, status: "new",
        evidence: { source: event.source, event_type: event.event_type, observed_at: event.observed_at, rule_key: rule.rule_key, rule_version: rule.version, asset_id: asset?.id || null, asset_criticality: asset?.criticality || null, internet_exposed: asset?.internet_exposed || false, confidence_status:"uncalibrated", confidence_note:"Placeholder neutro 0.5; não é probabilidade nem confiança estatística validada.", risk_score_method:"rule_base_score_plus_asset_context_v1" }
      };
      const inserted = await db("swiri_detections?on_conflict=workspace_id,fingerprint", "POST", row, "resolution=ignore-duplicates,return=representation");
      if (inserted?.length) created.push(inserted[0]);
    }
    // Contextual intelligence: GitHub activity is profiled without treating ordinary pushes as security incidents.
    let context: any = { profile: "generic_event", confidence: "limited", note: "Evento avaliado pelas regras habilitadas." };
    if (event.event_type === "github.repository.activity") {
      const p = event.payload || {};
      const repo = String(p.repository || "");
      const actor = String(p.actor || "");
      const recent = await db(`swiri_telemetry_events?select=id,observed_at,payload&workspace_id=eq.${encodeURIComponent(workspaceId)}&event_type=eq.github.repository.activity&observed_at=gte.${encodeURIComponent(new Date(Date.now()-24*60*60*1000).toISOString())}&order=observed_at.desc&limit=500`);
      const same = (recent || []).filter((x: any) => String(x.payload?.repository || "") === repo && String(x.payload?.actor || "") === actor);
      const now = Date.parse(event.observed_at || new Date().toISOString());
      const tenMin = same.filter((x: any) => { const t=Date.parse(x.observed_at||""); return Number.isFinite(t)&&Math.abs(now-t)<=10*60*1000; });
      const commit = String(p.commit_sha || "");
      const duplicateCommit = commit ? same.filter((x: any) => String(x.payload?.commit_sha || "") === commit).length : 0;
      const refs = [...new Set(same.map((x: any) => String(x.payload?.ref || "")).filter(Boolean))];
      const eventName = String(p.event_name || p.action || "unknown");
      const burstReview = tenMin.length >= 12;
      context = {
        profile: "github_repository_activity",
        assessment: burstReview ? "review_recommended" : "routine_activity",
        confidence: "contextual_not_probabilistic",
        repository: repo || null,
        actor: actor || null,
        event_name: eventName,
        same_actor_repository_events_24h: same.length,
        same_actor_repository_events_10m: tenMin.length,
        distinct_refs_24h: refs.length,
        repeated_commit_observations: duplicateCommit,
        burst_review_threshold: 12,
        review_recommended: burstReview,
        note: burstReview
          ? "Volume concentrado para o mesmo ator/repositório; revisar contexto humano/automação. Não constitui detecção confirmada."
          : "Atividade compatível com o padrão observado; push isolado não é tratado como incidente."
      };
    }
    return reply({ ok: true, event_id: event.id, evaluated_rules: (rules || []).length, matches_created: created.length, detections: created, context, engine: "deterministic-contextual-analysis-v2", execution: "analysis_only" }, 200, origin);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Erro interno.";
    const status = /Sessão/i.test(msg) ? 401 : 400;
    return reply({ ok: false, error: msg }, status, origin);
  }
});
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
function isMeaningfulCondition(value:any):boolean{
 if(value===null||["string","number","boolean"].includes(typeof value))return true;
 if(Array.isArray(value))return value.length>0&&value.every(isMeaningfulCondition);
 if(typeof value==="object")return Object.keys(value).length>0&&Object.values(value).every(isMeaningfulCondition);
 return false;
}
function isSyntheticEvent(event:any):boolean{
 const p=event?.payload||{};
 const marked=[p.__swiri_test,p.swiri_test,p.synthetic,p.test_mode,p.is_synthetic,p.test_event].some((v:any)=>v===true||v===1||String(v).toLowerCase()==="true"||v==="1");
 const classification=String(p.evidence_class||"").toLowerCase();
 return marked||["synthetic","test","fixture"].includes(classification)||String(event?.source||"").toLowerCase().startsWith("swiri-test:");
}
function ruleMatches(rule:any,event:any):boolean{
 return event.event_type===rule.event_type&&(!rule.source_pattern||String(event.source||"").toLowerCase().includes(String(rule.source_pattern).toLowerCase()))&&contains(event.payload||{},rule.match_conditions||{});
}
function conditionLeaves(value:any,prefix=""):string[]{
 if(value&&typeof value==="object"&&!Array.isArray(value)){
  return Object.entries(value).flatMap(([key,v])=>conditionLeaves(v,prefix?prefix+"."+key:key));
 }
 return prefix?[prefix]:[];
}
function readPath(value:any,path:string):{exists:boolean,value:any}{
 let current=value;
 for(const part of path.split(".")){
  if(!current||typeof current!=="object"||!Object.prototype.hasOwnProperty.call(current,part))return {exists:false,value:undefined};
  current=current[part];
 }
 return {exists:true,value:current};
}
function payloadPaths(value:any,prefix="",depth=0):string[]{
 if(depth>5||!value||typeof value!=="object")return [];
 return Object.entries(value).flatMap(([key,v])=>{
  const path=prefix?prefix+"."+key:key;
  return [path,...payloadPaths(v,path,depth+1)];
 });
}
async function validateRuleSet(workspaceId:string){
 const since=new Date(Date.now()-7*86400000).toISOString();
 const [rules,allEvents,profiles,assets,dependencies,detections]=await Promise.all([
  db("swiri_detection_rules?select=id,rule_key,name,event_type,source_pattern,match_conditions,severity,base_score,enabled,version&workspace_id=eq."+encodeURIComponent(workspaceId)+"&enabled=eq.true&limit=500"),
  db("swiri_telemetry_events?select=id,source,event_type,payload,observed_at&workspace_id=eq."+encodeURIComponent(workspaceId)+"&observed_at=gte."+encodeURIComponent(since)+"&order=observed_at.desc&limit=500"),
  db("swiri_behavior_profiles?select=id,actor_key,source_key,event_type,sample_count,active_days,observation_span_seconds,baseline_status,last_observed_at&workspace_id=eq."+encodeURIComponent(workspaceId)+"&limit=500"),
  db("swiri_assets?select=id,asset_key,name,criticality,internet_exposed,last_seen_at&workspace_id=eq."+encodeURIComponent(workspaceId)+"&limit=1000"),
  db("swiri_asset_dependencies?select=id,source_asset_id,target_asset_id,dependency_type,confidence,evidence_source&workspace_id=eq."+encodeURIComponent(workspaceId)+"&limit=2000"),
  db("swiri_detections?select=id,rule_id,severity,status,created_at,evidence&workspace_id=eq."+encodeURIComponent(workspaceId)+"&order=created_at.desc&limit=1000")
 ]);
 const events=Array.isArray(allEvents)?allEvents:[];
 const syntheticEvents=events.filter(isSyntheticEvent);
 const realEvents=events.filter((e:any)=>!isSyntheticEvent(e));
 const genericFixtures=[
  {name:"igualdade simples positiva",actual:{risk_indicator:"suspicious"},expected:{risk_indicator:"suspicious"},want:true},
  {name:"igualdade simples negativa",actual:{risk_indicator:"benign"},expected:{risk_indicator:"suspicious"},want:false},
  {name:"objeto aninhado positivo",actual:{security:{state:"alert",active:true}},expected:{security:{state:"alert"}},want:true},
  {name:"objeto aninhado negativo",actual:{security:{state:"ok",active:true}},expected:{security:{state:"alert"}},want:false},
  {name:"array por posição positiva",actual:{tags:["security","alert"]},expected:{tags:["security","alert"]},want:true},
  {name:"campo ausente negativo",actual:{action:"push"},expected:{event_name:"delete"},want:false}
 ].map(t=>({name:t.name,passed:contains(t.actual,t.expected)===t.want}));
 const ruleResults=(rules||[]).map((rule:any)=>{
  const conditions=rule.match_conditions&&typeof rule.match_conditions==="object"&&!Array.isArray(rule.match_conditions)?rule.match_conditions:null;
  const valid=typeof rule.rule_key==="string"&&rule.rule_key.length>0&&typeof rule.event_type==="string"&&rule.event_type.length>0&&["low","medium","high","critical"].includes(rule.severity)&&Number.isFinite(Number(rule.base_score))&&Number(rule.base_score)>=0&&Number(rule.base_score)<=100&&conditions!==null&&isMeaningfulCondition(conditions)&&Number.isInteger(Number(rule.version))&&Number(rule.version)>0;
  const positiveEvent={event_type:rule.event_type,source:rule.source_pattern||"swiri-validation-fixture",payload:conditions||{}};
  const positive=valid&&ruleMatches(rule,positiveEvent);
  const negativePayload=negateFixture(conditions||{});
  const negative=!ruleMatches(rule,{...positiveEvent,payload:negativePayload});
  const wrongType=!ruleMatches(rule,{...positiveEvent,event_type:"swiri.validation.wrong_event_type"});
  const wrongSource=rule.source_pattern? !ruleMatches(rule,{...positiveEvent,source:""}):true;
  const typeCandidates=realEvents.filter((event:any)=>event.event_type===rule.event_type);
  const candidates=typeCandidates.filter((event:any)=>!rule.source_pattern||String(event.source||"").toLowerCase().includes(String(rule.source_pattern).toLowerCase()));
  const matched=candidates.filter((event:any)=>ruleMatches(rule,event));
  const sourceSet=[...new Set(typeCandidates.map((e:any)=>String(e.source||"")))];
  const acceptedSourceSet=[...new Set(candidates.map((e:any)=>String(e.source||"")))];
  const leaves=conditionLeaves(conditions||{});
  const missingCounts=new Map<string,number>(),mismatchCounts=new Map<string,number>(),presentPaths=new Set<string>();
  for(const event of candidates){
   const payload=event.payload||{};
   for(const path of payloadPaths(payload))presentPaths.add(path);
   for(const path of leaves){
    const expected=readPath(conditions,path),actual=readPath(payload,path);
    if(!actual.exists)missingCounts.set(path,(missingCounts.get(path)||0)+1);
    else if(!contains(actual.value,expected.value))mismatchCounts.set(path,(mismatchCounts.get(path)||0)+1);
   }
  }
  const latest=candidates.reduce((v:any,e:any)=>!v||Date.parse(e.observed_at)>Date.parse(v)?e.observed_at:v,null);
  const missingPaths=[...missingCounts].sort((a,b)=>b[1]-a[1]).slice(0,12).map(([path,count])=>({path,events_affected:count}));
  const mismatchPaths=[...mismatchCounts].sort((a,b)=>b[1]-a[1]).slice(0,12).map(([path,count])=>({path,events_affected:count}));
  const diagnostic=typeCandidates.length===0?"no_event_type_sample":candidates.length===0?"source_pattern_mismatch":matched.length>0?"observed_match":missingPaths.length?"payload_field_missing":"payload_value_mismatch";
  return {rule_key:rule.rule_key,name:rule.name,event_type:rule.event_type,source_pattern:rule.source_pattern||null,version:rule.version,valid_definition:valid,fixture_tests:{positive,negative,wrong_event_type:wrongType,wrong_source:wrongSource,passed:[positive,negative,wrongType,wrongSource].filter(Boolean).length,total:4},type_events:typeCandidates.length,source_mismatch_events:typeCandidates.length-candidates.length,sample_events:candidates.length,matched_events:matched.length,distinct_sources:sourceSet.length,sources:sourceSet,accepted_sources:acceptedSourceSet,payload_paths_present:[...presentPaths].slice(0,40),condition_paths:leaves,missing_condition_paths:missingPaths,mismatched_condition_values:mismatchPaths,diagnostic,latest_sample_at:latest,match_rate:candidates.length?Number((matched.length/candidates.length).toFixed(4)):null,coverage_status:candidates.length===0?"no_real_sample":matched.length===0?"sample_without_match":"observed_match"};
 });
 const grouped=new Map<string,{source:string,event_type:string,count:number,matched:number,latest:string|null,event_names:string[],actions:string[],routine_count:number,classification:string}>();
 for(const event of realEvents){
  const key=String(event.source)+"|"+String(event.event_type);
  if(!grouped.has(key))grouped.set(key,{source:String(event.source),event_type:String(event.event_type),count:0,matched:0,latest:null,event_names:[],actions:[],routine_count:0,classification:"unclassified"});
  const g=grouped.get(key)!;g.count++;if(!g.latest||Date.parse(event.observed_at)>Date.parse(g.latest))g.latest=event.observed_at;
  const eventName=String(event.payload?.event_name||"").toLowerCase(),action=String(event.payload?.action||"").toLowerCase();
  if(eventName&&!g.event_names.includes(eventName))g.event_names.push(eventName);
  if(action&&!g.actions.includes(action))g.actions.push(action);
  if(event.event_type==="github.repository.activity"&&["push","workflow_dispatch"].includes(eventName))g.routine_count++;
  const applicable=(rules||[]).filter((rule:any)=>rule.event_type===event.event_type&&(!rule.source_pattern||String(event.source||"").toLowerCase().includes(String(rule.source_pattern).toLowerCase())));
  if(applicable.some((rule:any)=>ruleMatches(rule,event)))g.matched++;
 }
 for(const g of grouped.values())g.classification=g.routine_count===g.count&&g.routine_count>0?"routine_operational":g.routine_count>0?"mixed":"unclassified";\n const invalid=ruleResults.filter((x:any)=>!x.valid_definition||x.fixture_tests.passed!==4);
 const allFixtureTests=ruleResults.reduce((n:number,x:any)=>n+x.fixture_tests.total,0)+genericFixtures.length;
 const passedFixtureTests=ruleResults.reduce((n:number,x:any)=>n+x.fixture_tests.passed,0)+genericFixtures.filter(x=>x.passed).length;
 const actorCount=new Set(realEvents.map((e:any)=>String(e.payload?.actor||e.payload?.user_id||e.payload?.username||e.payload?.email||e.payload?.service_account||"").trim()).filter(Boolean)).size;
 const attributedEvents=realEvents.filter((e:any)=>String(e.payload?.actor||e.payload?.user_id||e.payload?.username||e.payload?.email||e.payload?.service_account||"").trim()).length;
 const linkedIds=new Set((dependencies||[]).flatMap((d:any)=>[d.source_asset_id,d.target_asset_id]));
 const graph={assets:(assets||[]).length,dependencies:(dependencies||[]).length,linked_assets:linkedIds.size,isolated_assets:(assets||[]).filter((a:any)=>!linkedIds.has(a.id)).length,unverified_edges:(dependencies||[]).filter((d:any)=>Number(d.confidence)<0.8||!d.evidence_source||/infer|unknown|manual_unverified/i.test(String(d.evidence_source))).length};
 const baseline={profiles:(profiles||[]).length,active:(profiles||[]).filter((x:any)=>x.baseline_status==="active").length,warming:(profiles||[]).filter((x:any)=>x.baseline_status==="warming").length,stale:(profiles||[]).filter((x:any)=>x.baseline_status==="stale").length,minimum_samples:30,minimum_active_days:2,minimum_span_hours:24,minimum_active_10m_buckets:6};
 const detectionStats={total:(detections||[]).length,new:(detections||[]).filter((d:any)=>d.status==="new").length,triaged:(detections||[]).filter((d:any)=>d.status==="triaged").length,promoted:(detections||[]).filter((d:any)=>d.status==="promoted").length,dismissed:(detections||[]).filter((d:any)=>d.status==="dismissed").length,resolved:(detections||[]).filter((d:any)=>d.status==="resolved").length,uncalibrated:(detections||[]).filter((d:any)=>d.evidence?.confidence_status!=="calibrated").length};
 const ruleCoverage=ruleResults.length?Number((ruleResults.filter((x:any)=>x.coverage_status==="observed_match").length/ruleResults.length*100).toFixed(1)):0;
 return {engine:"SWIRI Evidence Validation 1.2",mode:"read_only_dry_run",window_days:7,event_sample_limit:500,diagnostics:"field_names_only_no_payload_values",events_sampled:events.length,real_events_sampled:realEvents.length,synthetic_events_excluded:syntheticEvents.length,attributed_real_events:attributedEvents,distinct_real_actors:actorCount,rules_enabled:(rules||[]).length,rule_coverage_percent:ruleCoverage,synthetic_tests:{total:allFixtureTests,passed:passedFixtureTests,failed:allFixtureTests-passedFixtureTests,generic:genericFixtures,per_rule:ruleResults.map((x:any)=>({rule_key:x.rule_key,...x.fixture_tests}))},invalid_rules:invalid.length,rule_results:ruleResults,event_groups:[...grouped.values()],routine_event_groups:[...grouped.values()].filter(x=>x.routine_count>0),events_without_matching_rule:[...grouped.values()].filter(x=>x.matched===0&&x.classification!=="routine_operational"),rules_without_sample:ruleResults.filter((x:any)=>x.sample_events===0).map((x:any)=>x.rule_key),rules_with_sample_but_no_match:ruleResults.filter((x:any)=>x.sample_events>0&&x.matched_events===0).map((x:any)=>x.rule_key),baseline,graph,detection_stats:detectionStats,interpretation:"Eventos sintéticos são excluídos da cobertura real. Fixtures em memória testam apenas o contrato lógico do comparador; não geram telemetria, detecções ou baseline. Cobertura observada não mede recall sem conjunto rotulado de ameaças e benignos.",passed:invalid.length===0&&passedFixtureTests===allFixtureTests};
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
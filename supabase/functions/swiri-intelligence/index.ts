const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ALLOWED_ORIGINS = (Deno.env.get("SWIRI_ALLOWED_ORIGINS") || "https://onsitelimavirtual.github.io").split(",").map(v=>v.trim()).filter(Boolean);
const headers = {apikey:SERVICE_KEY,Authorization:"Bearer "+SERVICE_KEY,"Content-Type":"application/json"};
function reply(data:unknown,status=200,origin=""){const h=new Headers({"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin"});if(origin&&ALLOWED_ORIGINS.includes(origin)){h.set("Access-Control-Allow-Origin",origin);h.set("Access-Control-Allow-Headers","authorization, apikey, content-type, x-client-info");h.set("Access-Control-Allow-Methods","GET, POST, OPTIONS");}return new Response(JSON.stringify(data),{status,headers:h});}
async function authUser(req:Request){const a=req.headers.get("Authorization")||"";if(!a.startsWith("Bearer "))throw new Error("Sessão ausente.");const r=await fetch(SUPABASE_URL+"/auth/v1/user",{headers:{apikey:ANON_KEY,Authorization:a}});if(!r.ok)throw new Error("Sessão inválida.");return await r.json();}
async function db(path:string,method="GET",body?:unknown,prefer="return=representation"){const r=await fetch(SUPABASE_URL+"/rest/v1/"+path,{method,headers:{...headers,Prefer:prefer},body:body===undefined?undefined:JSON.stringify(body)});const t=await r.text();let j:any=null;try{j=t?JSON.parse(t):null;}catch{j=t;}if(!r.ok)throw new Error(typeof j==="object"?(j.message||j.details||r.statusText):String(j));return j;}
async function roleFor(wid:string,uid:string){const w=await db("swiri_workspaces?select=id,owner_id&id=eq."+encodeURIComponent(wid)+"&limit=1");if(!w?.length)return null;if(w[0].owner_id===uid)return "owner";const m=await db("swiri_workspace_members?select=role&workspace_id=eq."+encodeURIComponent(wid)+"&user_id=eq."+encodeURIComponent(uid)+"&limit=1");return m?.[0]?.role||null;}
async function hash(v:string){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");}
function median(a:number[]){if(!a.length)return 0;const s=[...a].sort((x,y)=>x-y),m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2;}
function percentileScore(value:number,base:number,mad:number){if(base===0&&value===0)return 0;const robust=(value-base)/(1.4826*Math.max(mad,0.5));return Math.max(0,Math.min(100,Math.round((robust-2)*18+25)));}
function iso(t:number){return new Date(t).toISOString();}
async function analyzeBehavior(wid:string,eventId:string){
 const rows=await db("swiri_telemetry_events?select=id,source,event_type,payload,observed_at&workspace_id=eq."+encodeURIComponent(wid)+"&order=observed_at.desc&limit=2000");
 const target=(rows||[]).find((x:any)=>x.id===eventId);
 if(!target)throw new Error("Evento não encontrado neste workspace.");
 const p=target.payload||{};
 const actor=String(p.actor||p.user_id||p.username||p.email||p.service_account||"").trim();
 const identified=actor.length>0;
 const actorKey=await hash(identified?actor.toLowerCase():"unattributed:"+eventId);
 let baseline:any={baseline_status:"warming",sample_count:0,active_days:0,observation_span_seconds:0,median_events_per_10m:0,mad_events_per_10m:0,baseline_version:"ueba-lite-2"};
 if(identified){
  baseline=await db("rpc/swiri_refresh_behavior_profile","POST",{
   p_workspace_id:wid,p_source:String(target.source||"*"),p_event_type:String(target.event_type||"*"),p_actor:actor
  });
 }
 const now=Date.parse(target.observed_at||new Date().toISOString());
 const current=identified?(rows||[]).filter((x:any)=>{
  const q=x.payload||{};const a=String(q.actor||q.user_id||q.username||q.email||q.service_account||"").trim();
  const t=Date.parse(x.observed_at||"");
  return a&&a.toLowerCase()===actor.toLowerCase()&&String(x.source||"*")===String(target.source||"*")&&String(x.event_type||"*")===String(target.event_type||"*")&&Number.isFinite(t)&&Math.floor(t/600000)===Math.floor(now/600000);
 }).length:0;
 const ready=identified&&baseline.baseline_status==="active";
 const score=ready?percentileScore(current,Number(baseline.median_events_per_10m||0),Number(baseline.mad_events_per_10m||0)):0;
 const reasons:string[]=[];
 if(!identified)reasons.push("Evento sem ator identificável; não participa de baseline comportamental.");
 else if(!ready)reasons.push("Baseline em aquecimento: mínimo de 30 eventos atribuídos, 24 horas de histórico, 2 dias ativos e 6 intervalos de 10 minutos com atividade.");
 else if(score>=50)reasons.push("Frequência atual acima da referência histórica de intervalos ativos; revisar contexto antes de classificar como incidente.");
 else reasons.push("Frequência dentro da faixa histórica observada; isso não comprova ausência de ameaça.");
 const observation={workspace_id:wid,telemetry_event_id:eventId,actor_key:actorKey,feature_vector:{
  events_in_current_10m:current,baseline_median_10m:Number(baseline.median_events_per_10m||0),
  baseline_mad_10m:Number(baseline.mad_events_per_10m||0),historical_events:Number(baseline.sample_count||0),
  active_days:Number(baseline.active_days||0),observation_span_seconds:Number(baseline.observation_span_seconds||0),
  source:String(target.source||"*"),event_type:String(target.event_type||"*"),baseline_status:identified?baseline.baseline_status:"unattributed",
  baseline_version:"ueba-lite-2"
 },anomaly_score:score,reasons,observed_at:target.observed_at};
 await db("swiri_behavior_observations?on_conflict=workspace_id,telemetry_event_id","POST",observation,"resolution=merge-duplicates,return=minimal");
 return {event_id:eventId,actor_ref:actorKey.slice(0,12),baseline_status:identified?baseline.baseline_status:"unattributed",
  historical_events:Number(baseline.sample_count||0),active_days:Number(baseline.active_days||0),
  observation_span_seconds:Number(baseline.observation_span_seconds||0),active_10m_buckets:Number(baseline.active_10m_buckets||0),
  events_current_10m:current,median_10m:Number(baseline.median_events_per_10m||0),mad_10m:Number(baseline.mad_events_per_10m||0),
  anomaly_score:score,classification:!identified?"unattributed":!ready?"insufficient_baseline":score>=75?"high_deviation":score>=50?"review_recommended":"within_observed_range",
  reasons,training_policy:"UEBA Lite 2: baseline exige volume, duração e dias ativos mínimos. Nenhum evento é rotulado automaticamente como benigno e nenhuma ação é executada."};
}
async function simulateImpact(wid:string,assetId:string){
 const [assets,deps]=await Promise.all([
  db("swiri_assets?select=id,asset_key,name,criticality,internet_exposed,asset_type,environment&workspace_id=eq."+encodeURIComponent(wid)+"&limit=1000"),
  db("swiri_asset_dependencies?select=source_asset_id,target_asset_id,dependency_type,criticality_weight,confidence,evidence_source&workspace_id=eq."+encodeURIComponent(wid)+"&limit=3000")
 ]);
 const root=(assets||[]).find((x:any)=>x.id===assetId);if(!root)throw new Error("Ativo não encontrado neste workspace.");
 const byId=new Map((assets||[]).map((a:any)=>[a.id,a]));const reverse=new Map<string,any[]>();for(const d of deps||[]){if(!reverse.has(d.target_asset_id))reverse.set(d.target_asset_id,[]);reverse.get(d.target_asset_id)!.push(d);}
 const visited=new Set<string>([assetId]);const queue=[{id:assetId,depth:0,path:[assetId],confidence:1,weight:1}];const affected:any[]=[];let cycles=0,maxDepth=0;
 while(queue.length){const cur=queue.shift()!;if(cur.depth>=8)continue;for(const edge of reverse.get(cur.id)||[]){const next=edge.source_asset_id;if(cur.path.includes(next)){cycles++;continue;}if(visited.has(next))continue;const asset=byId.get(next);if(!asset)continue;visited.add(next);const depth=cur.depth+1;maxDepth=Math.max(maxDepth,depth);const confidence=cur.confidence*Number(edge.confidence??0.5);const weight=cur.weight*Number(edge.criticality_weight??1);const crit=({low:15,medium:35,high:65,critical:90} as Record<string,number>)[String(asset.criticality)]||25;const exposure=asset.internet_exposed?10:0;const impact=Math.min(100,Math.round((crit+exposure)*Math.min(1,confidence)*Math.min(1.5,weight)/1.5));affected.push({asset_id:asset.id,asset_key:asset.asset_key,name:asset.name,criticality:asset.criticality,depth,confidence:Number(confidence.toFixed(3)),impact_score:impact,evidence_source:edge.evidence_source,dependency_type:edge.dependency_type});queue.push({id:next,depth,path:[...cur.path,next],confidence,weight});}}
 const rootCrit=({low:15,medium:35,high:65,critical:90} as Record<string,number>)[String(root.criticality)]||25;
 const total=affected.length;const avg=total?Math.round(affected.reduce((s,x)=>s+x.impact_score,0)/total):0;
 return {scenario:"hypothetical_asset_unavailability",status:total?"simulated_with_registered_dependencies":"no_dependency_evidence",root:{id:root.id,key:root.asset_key,name:root.name,criticality:root.criticality,internet_exposed:root.internet_exposed},direct_and_transitive_affected:total,impact_index:total?Math.min(100,Math.round(rootCrit*.35+avg*.65)):0,maximum_depth:maxDepth,cycles_detected:cycles,affected:affected.sort((a,b)=>b.impact_score-a.impact_score),graph_edges_considered:(deps||[]).length,limitations:["Simulação baseada somente nas dependências cadastradas.","Relações inferidas não equivalem a dependências comprovadas.","Não representa propagação temporal nem execução real.","Nenhum ativo, incidente ou playbook foi alterado."]};
}
Deno.serve(async(req:Request)=>{const origin=req.headers.get("Origin")||"";if(req.method==="OPTIONS"){if(origin&&!ALLOWED_ORIGINS.includes(origin))return reply({ok:false,error:"Origem não autorizada."},403);return reply({ok:true},200,origin);}if(origin&&!ALLOWED_ORIGINS.includes(origin))return reply({ok:false,error:"Origem não autorizada."},403,origin);if(req.method==="GET")return reply({ok:true,engine:"SWIRI Intelligence 3.3",version:2,capabilities:["ueba_lite_adaptive","digital_twin_graph"]},200,origin);if(req.method!=="POST")return reply({ok:false,error:"Método não permitido."},405,origin);if(!SUPABASE_URL||!ANON_KEY||!SERVICE_KEY)return reply({ok:false,error:"Backend sem configuração."},503,origin);try{const user=await authUser(req);const raw=await req.text();if(raw.length>32768)return reply({ok:false,error:"Corpo excede 32 KB."},413,origin);const body=raw?JSON.parse(raw):{};const wid=String(body.workspace_id||"");const action=String(body.action||"");if(!wid||!["analyze_behavior","simulate_impact"].includes(action))return reply({ok:false,error:"workspace_id ou ação inválida."},400,origin);const role=await roleFor(wid,user.id);if(!["owner","admin","analyst"].includes(String(role)))return reply({ok:false,error:"Acesso negado ao workspace ou perfil sem permissão."},403,origin);if(action==="analyze_behavior"){const eventId=String(body.event_id||"");if(!eventId)return reply({ok:false,error:"event_id obrigatório."},400,origin);return reply({ok:true,engine:"SWIRI-UEBA-Lite-1.0",result:await analyzeBehavior(wid,eventId)},200,origin);}const assetId=String(body.asset_id||"");if(!assetId)return reply({ok:false,error:"asset_id obrigatório."},400,origin);return reply({ok:true,engine:"SWIRI-Digital-Twin-Graph-1.0",result:await simulateImpact(wid,assetId)},200,origin);}catch(e){const msg=e instanceof Error?e.message:"Erro interno.";return reply({ok:false,error:msg},/Sessão/i.test(msg)?401:400,origin);}});

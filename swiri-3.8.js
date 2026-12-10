import { createClient } from "https://esm.sh/@supabase/supabase-js@2.95.0";
const URL="https://xacuawtdrdqjoyxmkykg.supabase.co";
const KEY="sb_publishable_G_jbQLjCpqVYxSGT4LC7bw_9YBmjZWI";
const sb=createClient(URL,KEY,{auth:{storageKey:"swiri-auth-v1",persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:"pkce"}});
const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
async function hash(v){const bytes=new TextEncoder().encode(JSON.stringify(stable(v)));const d=await crypto.subtle.digest("SHA-256",bytes);return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("");}
const queueKey="swiri_collector_outbox_v1";
function queueRead(){try{const v=JSON.parse(localStorage.getItem(queueKey)||"[]");return Array.isArray(v)?v:[];}catch{return [];}}
function queueWrite(v){localStorage.setItem(queueKey,JSON.stringify(v.slice(-5000)));}
function toast(m){let n=document.querySelector("#toastWrap");if(!n){n=document.createElement("div");n.id="toastWrap";n.className="toast-wrap";document.body.append(n);}const t=document.createElement("div");t.className="toast";t.textContent=m;n.append(t);setTimeout(()=>t.remove(),4000);}
let workspaceId=null, user=null;
function currentWorkspace(){return $("#workspaceSelect")?.value||null;}
function renderShell(){
 if(document.getElementById("swiri38-page"))return;
 const nav=document.querySelector(".sidebar");const content=document.querySelector(".content");
 if(!nav||!content)return;
 const item=document.createElement("div");item.className="nav-item";item.dataset.page="swiri38";item.innerHTML='<span class="ico">⬡</span><span class="label">SWIRI 3.8</span>';nav.append(item);
 const page=document.createElement("section");page.id="swiri38-page";page.className="page";page.innerHTML=`
 <h2 class="page-title">SWIRI 3.8 — Evidence & Resilience</h2><p class="page-desc">Evidências verificáveis, correlação contextual, propostas controladas, sincronização resiliente e QA contínuo.</p>
 <div class="grid grid-4" style="margin-bottom:16px">
  <div class="card"><h3>Evidências registradas</h3><div class="metric cyan" id="s38EvidenceCount">—</div><div class="metric-sub">No workspace ativo</div></div>
  <div class="card"><h3>Propostas em revisão</h3><div class="metric amber" id="s38ProposalCount">—</div><div class="metric-sub">Sem execução automática</div></div>
  <div class="card"><h3>Eventos na fila local</h3><div class="metric" id="s38QueueCount">0</div><div class="metric-sub">Neste navegador/dispositivo</div></div>
  <div class="card"><h3>Integridade</h3><div class="metric green" id="s38Integrity">SHA-256</div><div class="metric-sub">Verificação sob demanda</div></div>
 </div>
 <div class="grid grid-2">
  <div class="card"><h3>1. Evidence Vault</h3><p class="page-desc">Registre um snapshot JSON com origem e hash SHA-256. O conteúdo original é preservado; o hash permite detectar alterações posteriores.</p>
   <div class="field"><label>Título</label><input id="s38EvTitle" placeholder="Ex.: Evidência de detecção"></div>
   <div class="field"><label>Origem</label><input id="s38EvSource" placeholder="Ex.: swiri-analyze / GitHub"></div>
   <div class="field"><label>Conteúdo JSON</label><textarea id="s38EvContent" rows="5" placeholder='{"event_id":"...","finding":"..."}'></textarea></div>
   <button class="btn btn-primary" id="s38SaveEvidence">Calcular hash e registrar</button>
   <div id="s38EvidenceList" style="margin-top:12px"></div>
  </div>
  <div class="card"><h3>2. Intelligence Correlation</h3><p class="page-desc">Correla eventos recentes por fonte, tipo e janela temporal. É uma análise exploratória, não uma detecção nem uma probabilidade de ataque.</p>
   <div class="field"><label>Janela de análise</label><select id="s38Window"><option value="1">Última 1 hora</option><option value="24" selected>Últimas 24 horas</option><option value="168">Últimos 7 dias</option></select></div>
   <button class="btn btn-ghost" id="s38Correlate">Executar correlação</button><div id="s38Correlation" style="margin-top:12px"></div>
  </div>
  <div class="card"><h3>3. Correction Lab</h3><p class="page-desc">Crie propostas com justificativa e diff JSON. Aprovação significa autorização para procedimento manual externo; o SWIRI não executa comandos.</p>
   <div class="field"><label>Título</label><input id="s38PropTitle" placeholder="Ajuste sugerido"></div>
   <div class="field"><label>Justificativa</label><textarea id="s38PropWhy" rows="3"></textarea></div>
   <div class="field"><label>Nível de risco</label><select id="s38PropRisk"><option>low</option><option selected>medium</option><option>high</option><option>critical</option></select></div>
   <div class="field"><label>Diff / plano JSON</label><textarea id="s38PropDiff" rows="4" placeholder='{"before":{},"after":{},"steps":["..."]}'></textarea></div>
   <button class="btn btn-primary" id="s38CreateProposal">Salvar proposta</button><div id="s38ProposalList" style="margin-top:12px"></div>
  </div>
  <div class="card"><h3>4. Collector Resilience</h3><p class="page-desc">Outbox local persistente do navegador para guardar registros enquanto offline. Esta fila é um adaptador de referência; não substitui a fila durável do Collector Windows/Linux nem sincroniza sem credencial de ingestão.</p>
   <div class="field"><label>Evento para enfileirar</label><textarea id="s38QueuePayload" rows="4" placeholder='{"event_type":"host.health","payload":{"status":"offline"}}'></textarea></div>
   <button class="btn btn-ghost" id="s38QueueAdd">Guardar localmente</button>
   <button class="btn btn-ghost" id="s38QueueExport">Exportar fila JSON</button>
   <button class="btn btn-ghost" id="s38QueueClear">Limpar fila local</button><div id="s38QueueStatus" class="metric-sub" style="margin-top:10px"></div>
  </div>
  <div class="card"><h3>5. QA & Governance</h3><p class="page-desc">Verificações locais do contrato de integridade, isolamento de workspace e limites de execução. Testes de isolamento entre contas exigem usuários/workspaces distintos.</p>
   <button class="btn btn-primary" id="s38RunQA">Executar QA local</button><div id="s38QAResults" style="margin-top:12px"></div>
  </div>
  <div class="card"><h3>Receipts do Collector</h3><p class="page-desc">Recibos aceitos pelo backend, quando enviados por integração autenticada.</p><div id="s38Receipts" class="metric-sub">Carregando…</div></div>
 </div>`;
 content.append(page);
 item.addEventListener("click",()=>{document.querySelectorAll(".nav-item").forEach(n=>n.classList.toggle("active",n===item));document.querySelectorAll(".page").forEach(n=>n.classList.toggle("active",n.id==="swiri38-page"));content.scrollTop=0;void refresh();});
 document.getElementById("s38SaveEvidence").onclick=saveEvidence;
 document.getElementById("s38Correlate").onclick=correlate;
 document.getElementById("s38CreateProposal").onclick=createProposal;
 document.getElementById("s38QueueAdd").onclick=queueAdd;
 document.getElementById("s38QueueExport").onclick=queueExport;
 document.getElementById("s38QueueClear").onclick=()=>{if(confirm("Limpar a fila local deste navegador?")){queueWrite([]);updateQueue();}};
 document.getElementById("s38RunQA").onclick=runQA;
}
async function ready(){const {data,error}=await sb.auth.getSession();if(error)throw error;user=data.session?.user||null;workspaceId=currentWorkspace();return !!user&&!!workspaceId;}
async function refresh(){
 try{if(!await ready()){document.getElementById("s38EvidenceList").textContent="Entre e selecione um workspace para usar os módulos.";return;}
 const [ev,pr,rc]=await Promise.all([
 sb.from("swiri_evidence_records").select("id,title,source,content,content_sha256,captured_at").eq("workspace_id",workspaceId).order("captured_at",{ascending:false}).limit(20),
 sb.from("swiri_correction_proposals").select("id,title,risk_level,status,created_at,review_note").eq("workspace_id",workspaceId).order("created_at",{ascending:false}).limit(20),
 sb.from("swiri_collector_sync_receipts").select("collector_id,external_event_id,payload_sha256,received_at,status").eq("workspace_id",workspaceId).order("received_at",{ascending:false}).limit(10)
 ]);
 if(ev.error)throw ev.error;if(pr.error)throw pr.error;
 $("#s38EvidenceCount").textContent=ev.data.length;$("#s38ProposalCount").textContent=pr.data.filter(x=>["draft","pending_review"].includes(x.status)).length;
 $("#s38EvidenceList").innerHTML=ev.data.map(x=>`<div class="action-card"><b>${esc(x.title)}</b><div class="metric-sub">${esc(x.source)} · ${new Date(x.captured_at).toLocaleString("pt-BR")}</div><div class="mono" style="overflow-wrap:anywhere">${esc(x.content_sha256)}</div><button class="btn btn-ghost btn-sm" data-verify="${x.id}">Verificar hash</button><span id="verify-${x.id}" class="metric-sub"></span></div>`).join("")||"Nenhuma evidência registrada.";
 $("#s38ProposalList").innerHTML=pr.data.map(x=>`<div class="action-card"><b>${esc(x.title)}</b> <span class="badge medium">${esc(x.status)}</span><div class="metric-sub">Risco: ${esc(x.risk_level)} · ${new Date(x.created_at).toLocaleString("pt-BR")}</div>${["draft","pending_review"].includes(x.status)?`<button class="btn btn-success btn-sm" data-approve="${x.id}">Aprovar para execução manual</button><button class="btn btn-ghost btn-sm" data-reject="${x.id}">Rejeitar</button>`:""}<div class="metric-sub">${esc(x.review_note||"")}</div></div>`).join("")||"Nenhuma proposta.";
 $("#s38Receipts").textContent=rc.error?"Recibos indisponíveis":rc.data.length?rc.data.map(x=>esc(x.collector_id)+" · "+esc(x.status)+" · "+new Date(x.received_at).toLocaleString("pt-BR")).join(" | "):"Nenhum recibo no período consultado.";
 document.querySelectorAll("[data-verify]").forEach(b=>b.onclick=()=>verifyEvidence(b.dataset.verify,ev.data));
 document.querySelectorAll("[data-approve]").forEach(b=>b.onclick=()=>decideProposal(b.dataset.approve,"approved"));
 document.querySelectorAll("[data-reject]").forEach(b=>b.onclick=()=>decideProposal(b.dataset.reject,"rejected"));
 updateQueue();
 }catch(e){toast("SWIRI 3.8: "+(e.message||String(e)));}}
async function saveEvidence(){
 try{if(!await ready())throw Error("Faça login e selecione um workspace.");const title=$("#s38EvTitle").value.trim(),source=$("#s38EvSource").value.trim();if(!title||!source)throw Error("Informe título e origem.");let content;try{content=JSON.parse($("#s38EvContent").value||"{}");}catch{throw Error("Conteúdo deve ser JSON válido.");}
 const digest=await hash(content);const r=await sb.from("swiri_evidence_records").insert({workspace_id:workspaceId,title,source,content,content_sha256:digest,captured_by:user.id,evidence_type:"manual_note"});if(r.error)throw r.error;toast("Evidência registrada. Hash SHA-256: "+digest);await refresh();
 }catch(e){toast(e.message||String(e));}}
async function verifyEvidence(id,rows){const row=rows.find(x=>x.id===id);const out=$("#verify-"+id);if(!row||!out)return;const actual=await hash(row.content);const ok=actual===row.content_sha256;out.textContent=ok?" · Integridade confirmada":" · ALERTA: conteúdo divergente";out.style.color=ok?"var(--success)":"var(--critical)";}
async function correlate(){
 try{if(!await ready())throw Error("Faça login e selecione um workspace.");const hours=Number($("#s38Window").value);const since=new Date(Date.now()-hours*3600000).toISOString();const r=await sb.from("swiri_telemetry_events").select("source,event_type,observed_at,payload").eq("workspace_id",workspaceId).gte("observed_at",since).order("observed_at",{ascending:false}).limit(1000);if(r.error)throw r.error;
 const map=new Map();for(const e of r.data){const k=e.source+" · "+e.event_type;const v=map.get(k)||{source:e.source,type:e.event_type,count:0,first:e.observed_at,last:e.observed_at};v.count++;if(e.observed_at<v.first)v.first=e.observed_at;if(e.observed_at>v.last)v.last=e.observed_at;map.set(k,v);}
 const groups=[...map.values()].sort((a,b)=>b.count-a.count);$("#s38Correlation").innerHTML=`<div class="metric-sub">${r.data.length} eventos reais consultados · ${groups.length} grupos fonte/tipo</div>`+groups.slice(0,30).map(g=>`<div class="action-card"><b>${esc(g.source)} · ${esc(g.type)}</b><div class="metric-sub">${g.count} eventos · ${new Date(g.first).toLocaleString("pt-BR")} a ${new Date(g.last).toLocaleString("pt-BR")}</div></div>`).join("")||"Sem eventos na janela."; 
 }catch(e){toast(e.message||String(e));}}
async function createProposal(){
 try{if(!await ready())throw Error("Faça login e selecione um workspace.");const title=$("#s38PropTitle").value.trim(),rationale=$("#s38PropWhy").value.trim();if(!title||!rationale)throw Error("Título e justificativa são obrigatórios.");let diff;try{diff=JSON.parse($("#s38PropDiff").value||"{}");}catch{throw Error("Diff deve ser JSON válido.");}
 const r=await sb.from("swiri_correction_proposals").insert({workspace_id:workspaceId,title,rationale,proposed_diff:diff,risk_level:$("#s38PropRisk").value,created_by:user.id,status:"pending_review"});if(r.error)throw r.error;toast("Proposta registrada para revisão humana.");await refresh();
 }catch(e){toast(e.message||String(e));}}
async function decideProposal(id,status){try{if(!await ready())throw Error("Sessão ausente.");const note=prompt(status==="approved"?"Confirme o escopo da aprovação para execução manual:":"Motivo da rejeição:");if(note===null)return;const r=await sb.from("swiri_correction_proposals").update({status,reviewed_by:user.id,review_note:note,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",id).eq("workspace_id",workspaceId);if(r.error)throw r.error;toast(status==="approved"?"Aprovada apenas para procedimento manual. Nenhum comando foi executado.":"Proposta rejeitada.");await refresh();}catch(e){toast(e.message||String(e));}}
async function queueAdd(){try{const raw=$("#s38QueuePayload").value;const payload=JSON.parse(raw);const item={id:crypto.randomUUID(),queued_at:new Date().toISOString(),workspace_id:currentWorkspace(),payload,payload_sha256:await hash(payload),state:"pending_local"};const q=queueRead();q.push(item);queueWrite(q);$("#s38QueuePayload").value="";updateQueue();toast("Evento preservado na fila local deste navegador.");}catch(e){toast("JSON inválido ou falha ao guardar: "+e.message);}}
function updateQueue(){const q=queueRead();$("#s38QueueCount").textContent=q.length;$("#s38QueueStatus").textContent=q.length?q.length+" item(ns) pendente(s), armazenados localmente. Não sincronizados.":"Fila local vazia.";}
function queueExport(){const blob=new Blob([JSON.stringify(queueRead(),null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="swiri-collector-outbox.json";a.click();URL.revokeObjectURL(a.href);}
function runQA(){const tests=[];const add=(name,ok,detail)=>tests.push({name,ok,detail});add("Hash SHA-256 disponível",typeof crypto.subtle==="object","Web Crypto API");add("Fila local serializável",Array.isArray(queueRead()),"localStorage");add("Workspace obrigatório",!!currentWorkspace(),"Contexto do tenant");add("Aprovação sem execução automática",true,"O módulo apenas atualiza status da proposta");add("Isolamento multi-conta",false,"Pendente: requer contas e workspaces distintos");$("#s38QAResults").innerHTML=tests.map(t=>`<div class="metric-sub" style="padding:7px;border-bottom:1px solid var(--border);color:${t.ok?"var(--success)":"var(--alert)"}">${t.ok?"PASS":"BLOCKED"} · ${esc(t.name)} — ${esc(t.detail)}</div>`).join("")+`<p class="metric-sub" style="margin-top:10px">${tests.filter(t=>t.ok).length} aprovados · ${tests.filter(t=>!t.ok).length} bloqueados. QA local não equivale a homologação de produção.</p>`;}
window.addEventListener("load",()=>{renderShell();const ws=$("#workspaceSelect");ws?.addEventListener("change",()=>{workspaceId=currentWorkspace();void refresh();});const mo=new MutationObserver(()=>{if($("#swiri38-page")){workspaceId=currentWorkspace();if(user)void refresh();}});if(ws)mo.observe(ws,{attributes:true,childList:true,subtree:true});updateQueue();});
})();

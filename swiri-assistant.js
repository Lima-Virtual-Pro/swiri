import { createClient } from "https://esm.sh/@supabase/supabase-js@2.95.0";
(()=>{
 const URL="https://xacuawtdrdqjoyxmkykg.supabase.co",KEY="sb_publishable_G_jbQLjCpqVYxSGT4LC7bw_9YBmjZWI";
 const sb=createClient(URL,KEY,{auth:{storageKey:"swiri-auth-v1",persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:"pkce"}});
 const $=s=>document.querySelector(s),esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 function mount(){
  if($("#swiriAssistantPage"))return;
  const nav=$(".sidebar"),content=$(".content");if(!nav||!content)return;
  const style=document.createElement("style");style.textContent=`
   @media(max-width:760px){
    html,body{height:auto;min-height:100%;overflow:auto!important}
    .app{height:100dvh;min-height:100dvh;grid-template-rows:auto minmax(0,1fr) auto}
    .main{grid-template-columns:1fr;grid-template-rows:auto minmax(0,1fr);overflow:hidden;min-height:0}
    .sidebar{flex-direction:row;overflow-x:auto;overflow-y:hidden;white-space:nowrap;padding:8px;gap:5px;border-right:0;border-bottom:1px solid var(--border)}
    .nav-item{flex:0 0 auto;padding:9px 11px}
    .content{padding:14px;min-width:0;overflow:auto}
    .grid-2{grid-template-columns:minmax(0,1fr)!important}
    .grid-4{grid-template-columns:repeat(2,minmax(0,1fr))!important}
    table{display:block;overflow-x:auto;max-width:100%}
    #swiriAiMessages{height:min(48dvh,420px)!important;min-height:190px}
    #swiriAiForm{position:sticky;bottom:0;background:var(--panel);padding:8px 0}
    #swiriAiInput{min-width:100%!important;width:100%}
    #swiriAiSend{width:100%;justify-content:center}
   }
   @media(max-width:380px){.grid-4{grid-template-columns:minmax(0,1fr)!important}}
  `;document.head.append(style);
  const item=document.createElement("div");item.className="nav-item";item.dataset.page="swiriAssistant";item.innerHTML='<span class="ico">🤖</span><span class="label">Assistente IA</span>';
  item.addEventListener("click",()=>{document.querySelectorAll(".nav-item").forEach(x=>x.classList.toggle("active",x===item));document.querySelectorAll(".page").forEach(x=>x.classList.toggle("active",x.id==="swiriAssistantPage"));});nav.append(item);
  const page=document.createElement("section");page.className="page";page.id="swiriAssistantPage";page.innerHTML=`
   <h2 class="page-title">SWIRI Intelligence Assistant 3.8.3</h2>
   <p class="page-desc">Análise fundamentada em registros autorizados, com distinção entre fatos, interpretações e recomendações. Modo somente leitura.</p>
   <div class="card" style="max-width:900px">
    <div id="swiriAiStatus" class="engine-desc" role="status" aria-live="polite">Aguardando autenticação e workspace.</div>
    <div id="swiriAiMessages" aria-live="polite" style="height:360px;overflow:auto;display:flex;flex-direction:column;gap:12px;padding:12px 0">
     <div class="action-card"><b>Assistente SWIRI</b><p>Analiso incidentes, detecções, evidências, baseline UEBA, ativos e integrações. Não executo ações nem altero registros.</p></div>
    </div>
    <form id="swiriAiForm" style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap">
     <textarea id="swiriAiInput" rows="2" maxlength="4000" required placeholder="Pergunte sobre os dados deste workspace…" style="flex:1;min-width:220px;background:#0a0e14;border:1px solid var(--border);border-radius:8px;padding:12px;color:var(--text);font:inherit"></textarea>
     <button class="btn btn-primary" id="swiriAiSend" type="submit">Enviar</button>
    </form>
    <p class="engine-desc" style="margin-top:10px">A pergunta e um resumo limitado dos registros autorizados serão enviados ao Gemini. Não inclua dados pessoais desnecessários, senhas ou segredos.</p>
   </div>`;content.append(page);
  const form=$("#swiriAiForm"),input=$("#swiriAiInput"),send=$("#swiriAiSend"),messages=$("#swiriAiMessages"),status=$("#swiriAiStatus");
  function bubble(role,text){const d=document.createElement("div");d.className="action-card";const b=document.createElement("b");b.textContent=role;const p=document.createElement("p");p.style.whiteSpace="pre-wrap";p.textContent=text;d.append(b,p);messages.append(d);messages.scrollTop=messages.scrollHeight;}
  form.addEventListener("submit",async e=>{
   e.preventDefault();const question=input.value.trim();if(!question)return;
   const ws=$("#workspaceSelect")?.value;if(!ws){status.textContent="Selecione um workspace após entrar no SWIRI.";return;}
   const {data:{session},error}=await sb.auth.getSession();if(error||!session){status.textContent="Faça login no SWIRI para utilizar o assistente.";return;}
   bubble("Você",question);input.value="";send.disabled=true;send.textContent="Analisando…";status.textContent="Consultando evidências autorizadas e provedor de IA…";
   try{
    const r=await fetch(URL+"/functions/v1/swiri-assistant",{method:"POST",headers:{apikey:KEY,Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},body:JSON.stringify({workspace_id:ws,message:question})});
    const j=await r.json().catch(()=>({}));
    if(!r.ok||j.ok!==true){const detail=j.error||"Falha HTTP "+r.status;throw Error(detail+(j.attempts?.length?" ("+j.attempts.map(x=>x.model+": "+x.status).join("; ")+")":""));}
    bubble("SWIRI Intelligence · "+j.model+(j.fallback_used?" · contingência":""),j.answer);
    status.textContent="Resposta em "+(j.latency_ms||0)+" ms. Fontes: "+j.context_sources.filter(x=>x.available).map(x=>x.table+" ("+x.count+")").join(", ")+".";
   }catch(err){bubble("Aviso operacional",err.message||String(err));status.textContent="Consulta não concluída. Nenhuma alteração foi realizada.";}
   finally{send.disabled=false;send.textContent="Enviar";input.focus();}
  });
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();

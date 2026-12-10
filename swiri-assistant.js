import { createClient } from "https://esm.sh/@supabase/supabase-js@2.95.0";
(() => {
 const URL="https://xacuawtdrdqjoyxmkykg.supabase.co", KEY="sb_publishable_G_jbQLjCpqVYxSGT4LC7bw_9YBmjZWI";
 const sb=createClient(URL,KEY,{auth:{storageKey:"swiri-auth-v1",persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:"pkce"}});
 const $=s=>document.querySelector(s), esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 function mount(){
  if($("#swiriAssistantPage"))return;
  const nav=$(".sidebar"),content=$(".content");if(!nav||!content)return;
  const item=document.createElement("div");item.className="nav-item";item.dataset.page="swiriAssistant";item.innerHTML='<span class="ico">🤖</span><span class="label">Assistente IA</span>';item.addEventListener("click",()=>{document.querySelectorAll(".nav-item").forEach(x=>x.classList.toggle("active",x===item));document.querySelectorAll(".page").forEach(x=>x.classList.toggle("active",x.id==="swiriAssistantPage"));});nav.append(item);
  const page=document.createElement("section");page.className="page";page.id="swiriAssistantPage";page.innerHTML=`
   <h2 class="page-title">SWIRI Intelligence Assistant</h2><p class="page-desc">Assistente Gemini para interpretação de evidências e inteligência operacional. Acesso somente leitura, limitado ao workspace selecionado.</p>
   <div class="card" style="max-width:900px">
    <div id="swiriAiStatus" class="engine-desc" role="status">Aguardando autenticação e workspace.</div>
    <div id="swiriAiMessages" aria-live="polite" style="height:360px;overflow:auto;display:flex;flex-direction:column;gap:12px;padding:12px 0">
     <div class="action-card"><b>Assistente SWIRI</b><p>Posso explicar incidentes, detecções, evidências, baseline UEBA e propor próximos passos. Não executo ações nem altero registros.</p></div>
    </div>
    <form id="swiriAiForm" style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap">
     <textarea id="swiriAiInput" rows="2" maxlength="4000" required placeholder="Pergunte sobre os dados deste workspace…" style="flex:1;min-width:220px;background:#0a0e14;border:1px solid var(--border);border-radius:8px;padding:12px;color:var(--text);font:inherit"></textarea>
     <button class="btn btn-primary" id="swiriAiSend" type="submit">Enviar</button>
    </form>
    <p class="engine-desc" style="margin-top:10px">Privacidade: a pergunta e um resumo limitado dos registros autorizados serão enviados ao Gemini para gerar a resposta. Não inclua dados pessoais desnecessários, senhas ou segredos.</p>
   </div>`;
  content.append(page);
  const form=$("#swiriAiForm"),input=$("#swiriAiInput"),send=$("#swiriAiSend"),messages=$("#swiriAiMessages"),status=$("#swiriAiStatus");
  function bubble(role,text){const d=document.createElement("div");d.className="action-card";const b=document.createElement("b");b.textContent=role;const p=document.createElement("p");p.style.whiteSpace="pre-wrap";p.textContent=text;d.append(b,p);messages.append(d);messages.scrollTop=messages.scrollHeight;}
  form.addEventListener("submit",async e=>{
   e.preventDefault();const question=input.value.trim();if(!question)return;
   const ws=$("#workspaceSelect")?.value;if(!ws){status.textContent="Selecione um workspace após entrar no SWIRI.";return;}
   const {data:{session},error}=await sb.auth.getSession();if(error||!session){status.textContent="Faça login no SWIRI para utilizar o assistente.";return;}
   bubble("Você",question);input.value="";send.disabled=true;send.textContent="Consultando…";status.textContent="Consultando dados autorizados e Gemini (limite de 25 s)…";
   try{
    const r=await fetch(URL+"/functions/v1/swiri-assistant",{method:"POST",headers:{apikey:KEY,Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},body:JSON.stringify({workspace_id:ws,message:question})});
    const j=await r.json().catch(()=>({}));if(!r.ok||j.ok!==true){const detail=[j.error||"Falha HTTP "+r.status,j.provider_status?"HTTP Gemini "+j.provider_status:"",j.provider_error||""].filter(Boolean).join(" — ");throw Error(detail);}
    bubble("SWIRI Intelligence · "+j.model,j.answer);status.textContent="Resposta gerada. Fontes consultadas: "+j.context_sources.filter(x=>x.available).map(x=>x.table+" ("+x.count+")").join(", ")+".";
   }catch(err){bubble("Aviso",err.message||String(err));status.textContent="Não foi possível concluir a consulta.";}
   finally{send.disabled=false;send.textContent="Enviar";input.focus();}
  });
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();

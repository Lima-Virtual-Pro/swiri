const SUPABASE_URL=Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ALLOWED_ORIGINS=(Deno.env.get("SWIRI_ALLOWED_ORIGINS")||"https://onsitelimavirtual.github.io").split(",").map(x=>x.trim()).filter(Boolean);
const serviceHeaders={apikey:SERVICE_KEY,Authorization:"Bearer "+SERVICE_KEY,"Content-Type":"application/json"};
function reply(data:unknown,status=200,origin=""){const h=new Headers({"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin"});if(origin&&ALLOWED_ORIGINS.includes(origin)){h.set("Access-Control-Allow-Origin",origin);h.set("Access-Control-Allow-Headers","apikey, content-type, x-client-info");h.set("Access-Control-Allow-Methods","POST, OPTIONS");}return new Response(JSON.stringify(data),{status,headers:h});}
async function hash(v:string){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("");}
async function rpc(name:string,body:unknown){const r=await fetch(SUPABASE_URL+"/rest/v1/rpc/"+name,{method:"POST",headers:serviceHeaders,body:JSON.stringify(body)});const raw=await r.text();let data:any=null;try{data=raw?JSON.parse(raw):null;}catch{data=raw;}if(!r.ok)throw new Error(typeof data==="object"?(data?.message||data?.details||r.statusText):String(data));return data;}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("Origin")||"";
 if(req.method==="OPTIONS"){if(origin&&!ALLOWED_ORIGINS.includes(origin))return reply({ok:false,error:"Origem não autorizada."},403);return reply({ok:true},200,origin);}
 if(origin&&!ALLOWED_ORIGINS.includes(origin))return reply({ok:false,error:"Origem não autorizada."},403,origin);
 if(req.method!=="POST")return reply({ok:false,error:"Método não permitido."},405,origin);
 if(!SUPABASE_URL||!SERVICE_KEY)return reply({ok:false,error:"Serviço não configurado."},503,origin);
 try{
  const raw=await req.text();if(new TextEncoder().encode(raw).byteLength>2048)return reply({ok:false,error:"Corpo excede 2 KB."},413,origin);
  let body:any;try{body=raw?JSON.parse(raw):{};}catch{return reply({ok:false,error:"JSON inválido."},400,origin);}
  const visitor=String(body.visitor_id||"");
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(visitor))return reply({ok:false,error:"Identificador de visitante inválido."},400,origin);
  const forwarded=req.headers.get("cf-connecting-ip")||req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()||"";
  if(!forwarded)return reply({ok:false,error:"Não foi possível aplicar o limite de requisições."},503,origin);
  const ipHash=await hash(SERVICE_KEY+"|"+forwarded);
  const allowed=await rpc("swiri_public_counter_consume",{p_ip_hash:ipHash,p_limit:30});
  if(allowed!==true)return reply({ok:false,error:"Limite temporário atingido. Tente novamente em um minuto."},429,origin);
  const count=await rpc("swiri_register_public_access",{p_visitor_id:visitor});
  return reply({ok:true,count:Number(count)||0,window:"24h",rate_limit:"30 requests/minute/IP",privacy:"IP não é armazenado; apenas hash com chave do servidor."},200,origin);
 }catch(e){return reply({ok:false,error:e instanceof Error?e.message:"Falha no contador."},500,origin);}
});
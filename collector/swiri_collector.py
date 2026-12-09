#!/usr/bin/env python3
"""SWIRI Collector 0.1.0: coleta seletiva de eventos Windows/Linux; sem resposta remota."""
import argparse, json, os, platform, socket, subprocess, sys, time, urllib.request, urllib.error
from datetime import datetime, timezone
from pathlib import Path

VERSION = "0.2.0"
WIN_IDS = {4625, 4672, 4688, 4697, 4720, 4728, 4732, 1102}
WIN_FIELDS = {"LogonType","Status","SubStatus","AuthenticationPackageName","WorkstationName","IpAddress","ProcessName","ServiceName","TargetSid","PrivilegeList"}
LINUX_IDS = {"sshd","sudo","su","audit","auditd"}

def now():
    return datetime.now(timezone.utc).isoformat().replace("+00:00","Z")

def load_config(path):
    cfg=json.loads(path.read_text(encoding="utf-8"))
    for k in ("ingest_url","token"):
        if not isinstance(cfg.get(k),str) or not cfg[k].strip(): raise ValueError("Configuração ausente: "+k)
    if not cfg["ingest_url"].startswith("https://"): raise ValueError("ingest_url deve usar HTTPS")
    if not cfg["token"].startswith("swiri_") or any(c.isspace() for c in cfg["token"]):
        raise ValueError("Token SWIRI inválido")
    from urllib.parse import urlparse
    parsed=urlparse(cfg["ingest_url"])
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
        raise ValueError("ingest_url deve ser HTTPS válido, sem credenciais embutidas")
    poll=cfg.get("poll_seconds",15)
    if isinstance(poll,bool) or not isinstance(poll,(int,float)) or not 5 <= poll <= 300:
        raise ValueError("poll_seconds deve ser número entre 5 e 300")
    state_file=cfg.get("state_file",str(path.with_name("swiri-collector-state.json")))
    if not isinstance(state_file,str) or not state_file.strip():
        raise ValueError("state_file deve ser um caminho válido")
    excerpt=cfg.get("include_message_excerpt",False)
    if not isinstance(excerpt,bool):
        raise ValueError("include_message_excerpt deve ser booleano")
    cfg["poll_seconds"]=int(poll); cfg["state_file"]=state_file
    cfg["include_message_excerpt"]=excerpt
    return cfg

def read_state(path):
    try:
        obj=json.loads(path.read_text(encoding="utf-8"))
        if isinstance(obj,dict): return obj
        print("AVISO: checkpoint não é um objeto JSON; reiniciando estado vazio.",file=sys.stderr)
        return {}
    except FileNotFoundError:
        return {}
    except (json.JSONDecodeError,OSError) as e:
        # Não interrompe o agente por corrupção/indisponibilidade do checkpoint,
        # mas deixa o fato explícito para investigação e possível reprocessamento.
        print("AVISO: checkpoint ilegível ("+str(e)+"); estado reiniciado. Verifique possível reenvio de eventos.",file=sys.stderr)
        return {}

def save_state(path,state):
    path.parent.mkdir(parents=True,exist_ok=True); tmp=path.with_suffix(path.suffix+".tmp")
    tmp.write_text(json.dumps(state,ensure_ascii=False),encoding="utf-8")
    try: os.chmod(tmp,0o600)
    except OSError: pass
    tmp.replace(path)

def post(cfg,event):
    data=json.dumps(event,ensure_ascii=False,separators=(",",":")).encode()
    req=urllib.request.Request(cfg["ingest_url"],data=data,method="POST",headers={"Authorization":"Bearer "+cfg["token"],"Content-Type":"application/json","User-Agent":"SWIRI-Collector/"+VERSION})
    last=None
    for n in range(3):
        try:
            with urllib.request.urlopen(req,timeout=12) as r:
                result=json.loads(r.read(65536).decode())
                if not result.get("ok"): raise RuntimeError(result.get("error","SWIRI não confirmou o evento"))
                return
        except urllib.error.HTTPError as e:
            if e.code not in (408,429,500,502,503,504): raise RuntimeError("SWIRI rejeitou o evento: HTTP "+str(e.code))
            last=e
        except Exception as e: last=e
        if n<2: time.sleep(1.5*(n+1))
    raise RuntimeError("Falha após três tentativas: "+str(last))

def windows_events(last_id):
    import xml.etree.ElementTree as ET
    ids=" or ".join("EventID="+str(x) for x in sorted(WIN_IDS))
    xpath="*[System[(EventRecordID > "+str(max(0,last_id))+") and ("+ids+")]]"
    p=subprocess.run(["wevtutil","qe","Security","/q:"+xpath,"/f:xml","/c:200"],capture_output=True,text=True,timeout=25,encoding="utf-8",errors="replace")
    if p.returncode: raise RuntimeError("Sem acesso ao log Security: "+p.stderr[:250])
    raw=p.stdout.strip()
    if not raw: return []
    root=ET.fromstring(raw if raw.startswith("<Events") else "<Events>"+raw+"</Events>")
    out=[]
    for ev in root.iter():
        if ev.tag.split("}")[-1]!="Event": continue
        sysnode=next((x for x in ev if x.tag.split("}")[-1]=="System"),None)
        if sysnode is None: continue
        def child(parent,name):
            x=next((z for z in parent if z.tag.split("}")[-1]==name),None)
            return (x.text or "").strip() if x is not None else ""
        eid=int(child(sysnode,"EventID") or 0); rid=int(child(sysnode,"EventRecordID") or 0)
        if eid not in WIN_IDS or rid<=last_id: continue
        prov=next((x for x in sysnode if x.tag.split("}")[-1]=="Provider"),None)
        tm=next((x for x in sysnode if x.tag.split("}")[-1]=="TimeCreated"),None)
        ed=next((x for x in ev if x.tag.split("}")[-1]=="EventData"),None); fields={}
        if ed is not None:
            for x in ed:
                name=x.attrib.get("Name",""); val=(x.text or "").strip()
                if name in WIN_FIELDS and val: fields[name]=val[:300]
        out.append({"id":eid,"record":rid,"host":child(sysnode,"Computer") or socket.gethostname(),"provider":prov.attrib.get("Name","Security") if prov is not None else "Security","time":tm.attrib.get("SystemTime",now()) if tm is not None else now(),"fields":fields})
    return sorted(out,key=lambda x:x["record"])

def classify_linux_event(ident,message):
    """Classificação determinística e explicável; não representa probabilidade."""
    ident=(ident or "").strip().lower()
    low=(message or "").lower()
    if ident=="sshd":
        if any(s in low for s in ("maximum authentication attempts exceeded","too many authentication failures")):
            return "endpoint.linux.ssh_auth_failure","high"
        if any(s in low for s in ("failed password","invalid user","authentication failure","failed publickey")):
            return "endpoint.linux.ssh_auth_failure","medium"
        # Logins aceitos não são incidentes por si só; preservam-se fora do alerta.
        return None
    if ident=="sudo":
        if any(s in low for s in ("authentication failure","a password is required","not in the sudoers")):
            return "endpoint.linux.privileged_auth_failure","high"
        if "command=" in low or "session opened" in low:
            return "endpoint.linux.privileged_activity","medium"
        return None
    if ident=="su":
        if any(s in low for s in ("authentication failure","failed su")):
            return "endpoint.linux.privileged_auth_failure","high"
        if "session opened" in low:
            return "endpoint.linux.privileged_activity","medium"
        return None
    if ident in ("audit","auditd"):
        if "res=failed" in low or "result=failed" in low:
            return "endpoint.linux.audit_event","high"
        if any(s in low for s in ("user_login","user_auth","execve","avc: denied")):
            return "endpoint.linux.audit_event","low"
        return None
    return None

def linux_events(cursor):
    cmd=["journalctl","--no-pager","--output=json"]
    if cursor: cmd += ["--after-cursor",cursor]
    else: cmd += ["--lines=200"]
    p=subprocess.run(cmd,capture_output=True,text=True,timeout=25,encoding="utf-8",errors="replace")
    if p.returncode: raise RuntimeError("Falha ao ler journald: "+p.stderr[:250])
    out=[]; scanned_cursor=""
    for line in p.stdout.splitlines():
        try: x=json.loads(line)
        except Exception: continue
        row_cursor=str(x.get("__CURSOR") or "")
        if row_cursor: scanned_cursor=row_cursor
        ident=str(x.get("SYSLOG_IDENTIFIER") or x.get("_COMM") or "").lower()
        msg=str(x.get("MESSAGE") or "")
        classification=classify_linux_event(ident,msg)
        if not classification: continue
        typ,sev=classification
        try: ts=datetime.fromtimestamp(int(x.get("__REALTIME_TIMESTAMP"))/1e6,timezone.utc).isoformat().replace("+00:00","Z")
        except Exception: ts=now()
        out.append({"cursor":row_cursor,"type":typ,"severity":sev,"time":ts,"host":str(x.get("_HOSTNAME") or socket.gethostname()),"ident":ident,"priority":str(x.get("PRIORITY") or ""),"message":msg[:400]})
    return out,scanned_cursor

def send_windows(cfg,x):
    eid=x["id"]
    sev=("critical" if eid==1102 else "high" if eid in {4672,4697,4720,4728,4732} else "medium" if eid==4625 else "low")
    post(cfg,{"event_type":"endpoint.windows.security_event","severity":sev,"external_event_id":"win:"+x["host"]+":"+str(x["record"]),"observed_at":x["time"],"payload":{"asset_key":x["host"],"platform":"windows","provider":x["provider"],"event_id":eid,"record_id":x["record"],"event_data":x["fields"]}})

def send_linux(cfg,x):
    payload={"asset_key":x["host"],"platform":"linux","syslog_identifier":x["ident"],"priority":x["priority"]}
    if cfg.get("include_message_excerpt"): payload["message_excerpt"]=x["message"]
    post(cfg,{"event_type":x["type"],"severity":x["severity"],"external_event_id":"journal:"+x["cursor"],"observed_at":x["time"],"payload":payload})

def cycle(cfg,state,path):
    count=0
    if os.name=="nt":
        for x in windows_events(int(state.get("windows_record_id",0))):
            send_windows(cfg,x); state["windows_record_id"]=x["record"]; save_state(path,state); count+=1
    elif platform.system()=="Linux":
        cursor=str(state.get("linux_cursor") or "")
        items,scanned_cursor=linux_events(cursor)
        # Só avança o cursor depois de entregar todos os eventos selecionados.
        # Se um envio falhar, o próximo ciclo pode reenviar itens anteriores;
        # a deduplicação do SWIRI neutraliza esses reenvios sem pular eventos.
        for x in items:
            send_linux(cfg,x); count+=1
            # Checkpoint por evento entregue: se o limite 60/min ou uma falha
            # interromper o lote, o próximo ciclo retoma após o último sucesso.
            state["linux_cursor"]=x["cursor"]
            save_state(path,state)
        if scanned_cursor and (not items or state.get("linux_cursor") != scanned_cursor):
            state["linux_cursor"]=scanned_cursor
            save_state(path,state)
    else: raise RuntimeError("Sistema operacional não suportado")
    return count

def main():
    ap=argparse.ArgumentParser(description="Agente próprio de telemetria SWIRI")
    ap.add_argument("--config",default="swiri-collector.json"); ap.add_argument("--once",action="store_true")
    ap.add_argument("--version",action="version",version=VERSION); args=ap.parse_args()
    cp=Path(args.config).expanduser().resolve(); cfg=load_config(cp)
    sp=Path(cfg["state_file"]).expanduser().resolve(); state=read_state(sp)
    print("SWIRI Collector "+VERSION+" | "+platform.system()+" | "+socket.gethostname())
    while True:
        try: print(now()+" eventos enviados: "+str(cycle(cfg,state,sp)))
        except KeyboardInterrupt: return 0
        except Exception as e: print(now()+" erro: "+str(e),file=sys.stderr)
        if args.once: return 0
        time.sleep(max(5,min(int(cfg["poll_seconds"]),300)))
if __name__=="__main__": raise SystemExit(main())

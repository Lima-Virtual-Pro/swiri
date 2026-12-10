# SWIRI Collector 0.2.0

Agente próprio da Lima Virtual para coleta seletiva de eventos em Windows e Linux. Não depende de Wazuh ou de SIEM externo.

## Escopo
- Windows: canal Security via wevtutil; IDs 4625, 4672, 4688, 4697, 4720, 4728, 4732 e 1102.
- Linux: journald via journalctl; identificadores sshd, sudo, su, audit e auditd.
- Normalização para o endpoint genérico autenticado /functions/v1/swiri-ingest/event.
- HTTPS, token dedicado, timeout, três tentativas e checkpoint local.
- Não envia logs completos, não coleta credenciais e não executa ações remotas.

## Requisitos
Python 3.10+. Windows 10/11 ou Windows Server com permissão de leitura do log Security. Linux com systemd-journald, journalctl e permissão de leitura dos registros.

## Configuração
Crie swiri-collector.json:
{
  "ingest_url": "https://SEU-PROJETO.supabase.co/functions/v1/swiri-ingest/event",
  "token": "swiri_COLE_AQUI_O_TOKEN",
  "poll_seconds": 15,
  "state_file": "./swiri-collector-state.json",
  "include_message_excerpt": false
}

No painel SWIRI, cadastre uma integração com provedor swiri-collector e modo agent. Gere o token e guarde-o em cofre de segredos. Proteja o arquivo de configuração: Linux chmod 600; Windows restrinja ACLs à conta de serviço. Não comite o token.

## Execução
Teste um ciclo: python swiri_collector.py --config swiri-collector.json --once
Execução contínua: python swiri_collector.py --config swiri-collector.json

No Windows, execute com conta autorizada a ler o log Security. No Linux, confirme journalctl --no-pager -n 2 com a mesma conta do agente.

## Mapeamento inicial
- Windows 1102: severidade crítica (limpeza do log de auditoria).
- Windows 4672, 4697, 4720, 4728, 4732: alta.
- Windows 4625: média; 4688: baixa.
- Linux sshd: falha de autenticação média; excesso explícito de tentativas alta; login aceito não gera incidente isoladamente.
- Linux sudo/su: execução de comando ou abertura de sessão privilegiada média; falha de autenticação/permissão alta.
- Linux audit/auditd: falha explícita alta; eventos relevantes sem falha baixa; registros sem sinal relevante são ignorados.


O trecho de mensagem journald é omitido por padrão. include_message_excerpt=true habilita o envio de um trecho de até 400 caracteres, que pode conter dados pessoais; avalie necessidade e base legal antes de ativar. O backend cria uma detecção-base quando nenhuma regra personalizada corresponder: score inicial 25/45/70/85 para severidade baixa/média/alta/crítica, com acréscimo de criticidade e exposição do ativo. Esse score é determinístico, não é probabilidade calibrada.

## Limitações da versão 0.2.0
- Piloto técnico: ainda não é serviço Windows/Linux instalável, não possui instalador assinado, atualização automática, anti-tamper ou gestão centralizada.
- A fila local durável ainda não existe. Se o SWIRI ficar indisponível, o agente tenta novamente no próximo ciclo; uma interrupção prolongada pode resultar em perda de eventos.
- Não foi realizado teste ponta a ponta em hosts Windows/Linux reais. Validar permissões, rotação, indisponibilidade, duplicidade, carga e precisão antes de produção.
- As severidades são regras determinísticas explicáveis, não probabilidades calibradas nem diagnóstico definitivo. A classificação não substitui correlação temporal, baseline por ativo, threat intelligence validada ou revisão humana.

## Privacidade e checkpoint\n\n- O envio de trechos de mensagens Linux permanece desativado por padrão. Se habilitado, pode transmitir dados pessoais ou conteúdo sensível; minimize o escopo, defina finalidade/base legal, retenção e acesso antes de ativar.\n- O checkpoint local contém identificadores de posição/cursor, não deve ser editado manualmente e deve ter permissões restritas. Corrupção ou perda do checkpoint pode causar reprocessamento; a deduplicação do backend reduz duplicatas, mas não transforma o agente em fila durável.\n- O agente não possui spool persistente de eventos pendentes. Falhas prolongadas de rede podem resultar em perda de telemetria; não usar como único mecanismo de auditoria.\n\n## Roadmap
1. Fila local durável e retry/backoff com limite de disco.
2. Serviço/daemon e instaladores assinados.
3. Heartbeat e saúde do agente no painel.
4. Atualização segura, rotação de tokens e gestão centralizada.
5. Testes de carga, segurança e matriz de eventos por versão de SO.

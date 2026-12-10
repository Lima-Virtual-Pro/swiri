# SWIRI 3.6.2 — Detection Mapping & Operational Reliability

Data: 10/12/2026  
Branch: `portfoliolimavirtual`

## Entregue

- Ajuste do estado visual de inicialização: o aviso de carregamento agora é cancelado quando o módulo de autenticação carrega; se o aviso já apareceu, o estado é reconciliado enquanto a sessão é verificada.
- Relatórios JSON/CSV/PDF passam a distinguir os eventos carregados no dashboard (limite de 50) da amostra independente usada pelo QA.
- Relatório para impressão/PDF inclui diagnóstico por regra, com nomes de campos e contagens, sem exportar valores de payload.
- Catálogo de regras: evento Dependabot atualizado de `repository_vulnerability_alert` para `dependabot_alert`, conforme a documentação atual do GitHub.
- Ingestão SWIRI v13 passa a devolver classificação explícita para eventos GitHub: alerta de segurança, mudança administrativa, atividade rotineira ou evento não classificado. Não converte eventos `push` em alertas e não altera automaticamente a severidade.

## Componentes

- Frontend: `index.html`, SWIRI 3.6.2.
- Edge Function: `swiri-ingest`, versão 13, ACTIVE, autenticação por credencial de integração mantida.
- Regra alterada: `github-repository-vulnerability-alert`, versão 2, workspace principal.

## QA e limites

- A atualização do frontend foi gravada na branch `portfoliolimavirtual`.
- A Edge Function foi implantada e a versão ativa foi consultada.
- A regra do Dependabot foi atualizada e conferida no banco.
- Não foi possível executar uma ingestão autenticada ponta a ponta sem uma credencial de integração de teste; não compartilhe tokens no chat.
- O QA do workspace continua bloqueado até que existam eventos reais compatíveis, baseline UEBA madura, dependências verificadas e evidência de detecção positiva/negativa. Não se declara homologação comercial.
- Eventos de rotina como `push` e `workflow_dispatch` continuam sendo atividade comum, não alertas.

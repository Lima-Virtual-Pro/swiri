# SWIRI — Matriz de prontidão técnica e comercial

**Versão-base:** 10/12/2026  
**Objetivo:** transformar a evolução do SWIRI em evidências verificáveis antes de ampliar a comercialização.

## Critérios de status

- **Implementado/observado:** há funcionalidade ou evidência observável no produto.
- **Parcial/piloto:** existe implementação limitada, sem homologação completa.
- **Pendente:** não há evidência suficiente para declarar concluído.
- **Não aplicável:** fora do escopo atual.

## Matriz

| Frente | Estado inicial conhecido | Evidência exigida para conclusão |
|---|---|---|
| Dashboard e módulos operacionais | Implementado/observado | Testes funcionais por perfil e workspace |
| Autenticação | Implementado/observado | Testes de sessão, recuperação, revogação e MFA quando aplicável |
| Isolamento multi-workspace | Parcial / precisa auditoria | Testes negativos com usuários de workspaces distintos e revisão RLS |
| Ingestão webhook | Implementado/observado | Teste autenticado, inválido, duplicado, rate limit e replay |
| GitHub Actions telemetry | Implementado/observado | Execução real com URL em Actions Variables e token em Secrets; confirmação de evento persistido |
| Collector | Piloto | Serviço/instalador, fila durável, assinatura, atualização, anti-tamper e matriz de SO homologada |
| Motores de análise | Implementado/observado | Dataset de referência, falsos positivos/negativos, latência e reprodutibilidade |
| Scoring | Determinístico | Explicabilidade, documentação de pesos e validação com dados rotulados |
| Playbooks | Proposta e aprovação humana | Executor seguro, allowlist, aprovação, idempotência, timeout, rollback e evidência |
| Auditoria | Implementado/observado | Verificação independente de cadeia, controles de acesso e retenção |
| SWIRI Reports | Implementação inicial | Relatórios executivos/técnicos, agendamento, histórico, exportação e integridade |
| Relatórios operacionais | Implementação inicial | Exportação JSON/CSV e impressão/PDF a partir dos dados carregados; validar limites de histórico e testes com volume real |
| System Health | Primeira camada implementada | Sondas server-side, histórico, alertas, métricas e SLOs |
| Trust Center | Documentação inicial | Publicação, revisão jurídica/técnica e atualização contínua |
| SBOM | Implementado; execução validada | Workflow gera SBOM CycloneDX e publica artefato por execução; validar conteúdo e retenção por release |
| Varredura de vulnerabilidades | Implementado; execução validada | Trivy em push, PR, agenda semanal e execução manual; HIGH/CRITICAL corrigíveis bloqueiam o job; revisar relatórios periodicamente |
| Backup e recuperação | Runbook documentado; validação operacional pendente | Backup real, restauração em staging isolado, RPO/RTO medidos e evidência revisada |
| Pentest | Pendente | Relatório independente, correções e reteste |
| LGPD e contratos | Parcial | Inventário de dados, retenção, DPA, subprocessadores e canal de titulares |
| Comercial e suporte | Pendente | Planos, limites, SLA, onboarding, suporte, pricing e contratos |

## Portões de homologação

### Gate A — Segurança mínima
- Threat model aprovado.
- Revisão RLS e isolamento multi-tenant.
- Gestão de segredos e rotação.
- SBOM e vulnerabilidades críticas tratadas.
- Pentest e reteste.

### Gate B — Confiabilidade operacional
- Backup/restore demonstrado.
- Monitoramento e alertas com histórico.
- Testes de carga e limites.
- Runbooks de incidentes e recuperação.

### Gate C — Produto
- Fluxo de ingestão até relatório testado de ponta a ponta.
- Playbooks com execução controlada e sem efeitos colaterais não autorizados.
- Relatórios executivos e técnicos consistentes.
- Onboarding e documentação.

### Gate D — Comercial
- Pilotos com critérios de sucesso definidos.
- Evidência de valor e depoimentos autorizados.
- Planos, pricing, contrato, SLA e suporte.
- Métricas reais de uso, retenção e receita.

## Regras de comunicação

Não usar expressões como “certificado”, “100% seguro”, “compatível com todos os sistemas”, “tempo real garantido” ou “pronto para produção” sem evidência adequada. Distinguir sempre recurso implementado, piloto, planejado e validado independentemente.

## KPIs de produto e negócio

- Fontes conectadas e fontes com último evento recente.
- Eventos recebidos, analisados e rejeitados.
- Latência ingestão-análise.
- Detecções confirmadas, falsos positivos e falsos negativos.
- Tempo de triagem e resposta.
- Sucesso/falha de playbooks.
- Disponibilidade e taxa de erro.
- Clientes ativos, MRR/ARR, churn e margem bruta.


## Atualização de implantação — 10/12/2026

- Adicionado módulo **SWIRI Reports** com exportação local de JSON, CSV e visualização para impressão/PDF.
- O relatório informa o workspace e a quantidade de registros carregados em cada conjunto.
- A exportação é limitada ao conjunto atualmente carregado no cliente; não deve ser tratada como extração integral do banco.
- O fluxo de resposta permanece **manual_only**. Aprovar uma proposta ou roteiro não executa comandos externos.
- A URL de ingestão GitHub é lida de Actions Variables (`vars.SWIRI_INGEST_URL`); o token é lido de Actions Secrets (`secrets.SWIRI_INGEST_TOKEN`).

## Observações da auditoria Supabase — 10/12/2026

O projeto Supabase utilizado é compartilhado com outros aplicativos Lima Virtual. Por isso, nenhuma configuração global de Auth foi alterada nesta implantação.

- A tabela `swiri_integration_credentials` está com RLS habilitado e sem permissões diretas de SELECT/INSERT para `anon` e `authenticated`; o acesso de serviço permanece disponível ao `service_role`. O achado do advisor sobre ausência de políticas não equivale, isoladamente, a exposição pública.
- O advisor identificou proteção contra senhas vazadas desabilitada e opções MFA insuficientes no projeto compartilhado. A decisão de habilitar controles globais requer janela e avaliação de impacto sobre os demais aplicativos.
- O isolamento lógico das tabelas SWIRI utiliza políticas vinculadas à função `private.swiri_has_access`; ainda exige teste negativo com duas contas/workspaces independentes antes de ser declarado homologado.


## Atualização de QA e cadeia de suprimentos — 10/12/2026

- Adicionado workflow `.github/workflows/swiri-sbom.yml` para gerar inventário de componentes no formato CycloneDX e publicar o arquivo como artefato da execução.
- O SBOM é um inventário de composição; **não equivale a uma varredura de vulnerabilidades nem a uma certificação de segurança**.
- O workflow de QA agora é acionado também por mudanças na governança de playbooks e nas migrações SQL, evitando que alterações nesses contratos fiquem fora da bateria automatizada.
- Os testes de contrato verificam documentação e estrutura das migrações. Não substituem testes de integração autenticados nem comprovam isolamento multi-workspace.


## Scanner automatizado — 10/12/2026

- Criado `.github/workflows/swiri-security-scan.yml`.
- Scanner: Trivy filesystem, com verificações de vulnerabilidades, misconfigurações e segredos.
- Gatilhos: push na branch principal de trabalho, pull request, execução manual e agenda semanal.
- O pipeline considera HIGH e CRITICAL e ignora vulnerabilidades sem correção disponível para o gate de falha; o relatório SARIF é preservado como artefato e enviado ao GitHub Code Scanning quando disponível.
- Uma falha do scanner bloqueia o job. Achados precisam de triagem: confirmar componente afetado, versão, explorabilidade e correção; não presumir que todo alerta seja explorável.
- Limitação: o scanner de filesystem não realiza pentest dinâmico, não testa autenticação/RLS em runtime e não substitui análise de imagens de container ou infraestrutura cloud não incluídas no repositório.


## Evidência da primeira varredura — 10/12/2026

- Execução: [SWIRI Security Scanner #48449335384](https://github.com/onsitelimavirtual/swiri/actions/runs/48449335384).
- Resultado do job: **success**; instalação do Trivy, varredura filesystem, upload SARIF e retenção do artefato concluídos.
- Resultado SARIF inspecionado: **0 resultados** reportados pelo Trivy nesta execução.
- Artefato: `swiri-trivy-sarif-4`, retenção configurada para 30 dias.
- Escopo efetivo: filesystem do repositório, incluindo dependências/arquivos reconhecidos pelo Trivy, misconfigurações e padrões de segredos; severidades HIGH e CRITICAL, com `--ignore-unfixed`.
- Interpretação: zero resultados significa que nenhuma ocorrência dentro desse escopo e desses filtros foi reportada nesta execução. Não comprova ausência de vulnerabilidades, não testa serviços em runtime, não valida RLS/autorização e não substitui pentest.


## Melhoria de continuidade operacional — 10/12/2026

- Criado `docs/BACKUP_RECOVERY_RUNBOOK.md` com inventário, cópia lógica, restauração em staging, critérios de aceite e registro de ensaio.
- O procedimento destaca que o Supabase é compartilhado com outros aplicativos Lima Virtual e proíbe restauração de teste no projeto compartilhado.
- O runbook é documentação operacional, não evidência de backup habilitado ou restauração concluída. Todos os critérios permanecem pendentes até execução real em staging isolado.
- Adicionado `tests/test_security_baseline.py` com verificações estáticas para configuração do Trivy, proteção do contador público, idempotência por workspace e limites de segurança do Collector.
- Os novos testes não executam requisições autenticadas, não validam RLS em runtime e não substituem pentest.


## Revalidação de automações — 10/12/2026

- Scanner Trivy: execução [#48451292127](https://github.com/onsitelimavirtual/swiri/actions/runs/48451292127) concluída com sucesso após incluir a verificação da pasta de workflows.
- GitHub Pages: execução [#48451290155](https://github.com/onsitelimavirtual/swiri/actions/runs/48451290155) concluída com sucesso.
- SBOM e pacote de origem também concluíram com sucesso no ciclo anterior de commits.
- A aprovação do workflow comprova execução do processo, não ausência universal de vulnerabilidades nem homologação de runtime.


## SWIRI 3.2 — Inteligência contextual (10/12/2026)

- Frontend atualizado para apresentar perfil contextual de atividade GitHub: volume carregado, atores, repositórios, refs, commits repetidos e pico por minuto no conjunto consultado.
- O ciclo contabiliza eventos sem regra de cobertura em agregado, evitando inundar o console com uma linha repetida por evento.
- Edge Function `swiri-analyze` implantada na versão 3: além das regras determinísticas existentes, retorna contexto GitHub por ator/repositório, volume em 10 minutos, diversidade de refs e repetição de commit.
- Limite de revisão contextual: 12 eventos do mesmo ator/repositório em janela de 10 minutos. O resultado é uma recomendação de revisão, não uma detecção confirmada e não gera incidente automaticamente.
- Push normal não é classificado como ameaça. O perfil depende dos eventos efetivamente recebidos e é limitado à amostra de até 500 eventos recentes consultada pelo analisador.
- UEBA com baseline estatístico contínuo, aprendizado adaptativo e detecção multissinal permanece pendente; Digital Twin continua sem simulação de dependências.
- Playbooks continuam em aprovação humana e modo manual; nenhuma execução externa foi habilitada.
- Validação pendente: executar o ciclo autenticado em workspace de homologação, revisar contexto retornado e comparar com eventos rotulados antes de calibrar limites.


## Atualização 3.8.4 — Release Candidate (10/12/2026)

**Decisão: piloto controlado; comercialização final não aprovada.**

- Edge Function `swiri-assistant` ativa v14 com `verify_jwt=true`; autorização por proprietário ou membro explícito, fail closed, JWT/RLS e sem `service_role`.
- Migração RLS aplicada: seis políticas corrigidas em `swiri_collector_sync_receipts`, `swiri_correction_proposals` e `swiri_evidence_records`. Testes transacionais com contexto JWT simulado confirmaram isolamento de leitura; registros de teste foram revertidos.
- Testes locais: 36 Node.js + 50 Python aprovados. Não substituem teste HTTP com duas sessões reais.
- Permanecem pendentes: teste HTTP de isolamento com duas sessões reais, pentest, fontes Windows/Linux em hosts reais, backup/restore em staging, teste de carga, DPA, retenção, suboperadores, identificação jurídica, planos e SLA.
- Alertas globais de Auth (MFA insuficiente e proteção contra senhas vazadas desabilitada) não foram alterados porque o projeto Supabase é compartilhado com outros aplicativos.

Relatório: `../SWIRI_3.8.4_RELEASE_CANDIDATE.md`.

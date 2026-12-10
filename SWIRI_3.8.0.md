# SWIRI 3.8.0 — Evidence & Resilience

**Base:** SWIRI 3.7.0 / branch `portfoliolimavirtual`  
**Release branch:** `swiri-3.8`  
**Estado:** implementação inicial em homologação; não declarar prontidão comercial.

## Cinco prioridades
1. Evidências: snapshots JSON com hash SHA-256, origem, workspace, autor e verificação de integridade.
2. Inteligência correlacional: agrupamento temporal por fonte e tipo de evento; saída descritiva, não probabilidade nem detecção.
3. Correction Lab: propostas versionáveis com justificativa, diff JSON, risco, aprovação/rejeição e registro de revisão. Aprovação não executa ações.
4. Resiliência: outbox local de navegador, exportável, com idempotência local. O Collector nativo ainda precisa de spool persistente no host e sincronização autenticada.
5. QA contínuo: testes de contrato Node, checagens locais e bloqueio explícito para isolamento multi-tenant não testado.

## Segurança
- Tabelas novas usam RLS e escopo por workspace.
- Usuário pode ler dados do workspace ao qual pertence; criação de evidência/proposta exige owner/admin/analyst.
- Revisão de proposta limitada a owner/admin/analyst.
- Nenhuma chave privilegiada no frontend.
- Nenhum comando remoto executado.

## Pendências para homologação final
- Integrar fila durável ao Collector Windows/Linux e fazer replay autenticado, com retry/backoff e deduplicação server-side.
- Criar testes negativos de RLS com duas contas/workspaces.
- Testar em navegador/dispositivo real e em desconexão/reconexão.
- Adicionar recibos de ingestão na função backend sem expor credenciais.
- Executar QA de regressão do SWIRI 3.7.0 e pentest antes de promover a release.

# SWIRI 3.8.0 — Evidence & Resilience

## Implementação
- Evidence Vault: snapshots JSON com SHA-256, workspace e autor.
- Intelligence Correlation: agrupamento temporal exploratório por fonte/tipo, sem rotular correlação como detecção.
- Correction Lab: propostas, revisão humana e aprovação para execução manual; não executa comandos.
- Collector Resilience: outbox local do navegador; não substitui fila durável do Collector nativo.
- QA: verificações locais explícitas e bloqueio de teste multi-conta enquanto não houver contas/workspaces distintos.

## Banco
Migração Supabase `swiri_3_8_evidence_correction_collector` cria tabelas aditivas com RLS por workspace:
- swiri_evidence_records
- swiri_correction_proposals
- swiri_collector_sync_receipts

Os recibos são somente leitura para usuários autenticados. A gravação deverá ocorrer exclusivamente pelo fluxo backend autenticado do Collector/ingest.

## Limitações desta entrega
- A outbox implementada no frontend é local ao navegador e não substitui o spool durável do SWIRI Collector Windows/Linux.
- Não há execução remota nem resposta autônoma.
- A correlação é descritiva; não produz probabilidade, precisão ou recall.
- A verificação de integridade recalcula o hash do snapshot armazenado; não comprova autoria nem horário confiável.
- QA multi-tenant permanece bloqueado até teste com duas contas e workspaces isolados.

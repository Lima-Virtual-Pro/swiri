# SWIRI 3.8.4 — Relatório de validação do Release Candidate

**Classificação:** Release Candidate para piloto controlado — não aprovado como versão comercial final.

## Evidências

- Edge Function `swiri-assistant` ativa v14, `verify_jwt=true`.
- Migração RLS aplicada e registrada no Supabase.
- Seis políticas corrigidas em três tabelas: `swiri_collector_sync_receipts`, `swiri_correction_proposals` e `swiri_evidence_records`.
- Testes locais: 36 Node.js e 50 Python aprovados.
- Testes transacionais de RLS com contexto JWT simulado: quatro proprietários acessam seu workspace e não acessam workspace alheio; associação temporária analyst também foi validada.
- Registros sintéticos usados nos testes de leitura foram revertidos na mesma transação.

## Pendências comerciais

1. Teste HTTP ponta a ponta com duas sessões Supabase reais e JWTs independentes.
2. Pentest independente, correções e reteste.
3. Homologação de telemetria em hosts Windows e Linux reais.
4. Backup/restauração em staging com RTO/RPO medidos.
5. Teste de carga, limites, falhas 429/5xx e recuperação.
6. DPA, retenção/expurgo, suboperadores e transferências.
7. Identificação jurídica do fornecedor, contratos, planos e SLA.

O frontend público no branch ainda precisa receber o pacote 3.8.4 completo; a implantação do backend não atualiza automaticamente o GitHub Pages. A versão não deve ser anunciada como comercial final até fechar os portões acima.

# SWIRI 3.8.2 — Correção e auditoria de continuidade

## Recuperação da 3.8.1
Mantidos na branch swiri-3.8: Evidence Vault, correlação temporal descritiva, Correction Lab, outbox local exportável, módulo swiri-3.8.js, Assistente IA em swiri-assistant.js, Edge Function swiri-assistant, migração 202612100001_swiri_3_8_evidence_resilience.sql, testes de contrato e workflow de CI.

## Alterações 3.8.2
- Atualiza título, build e referências de QA no index.html para 3.8.2.
- Migra o endpoint Gemini para gemini-3.8-flash (GenerateContent API).
- Limita as consultas do assistente a colunas explicitamente selecionadas.
- Valida o tamanho original da pergunta antes da sanitização.
- Melhora o tratamento de erros HTTP do provedor.
- Preserva JWT obrigatório, validação de usuário, autorização do workspace via RLS e modo somente leitura.

## Segurança
A chave GEMINI_API_KEY continua somente nos Supabase Edge Function Secrets. Não inserir segredo no frontend ou GitHub. Consultas do assistente usam o JWT do usuário e RLS. Conteúdo integral das evidências não é enviado ao Gemini. A função não executa ações.

## Testes
- node --check swiri-3.8.js
- node --check swiri-assistant.js
- node --test tests/swiri-3.8-contract.test.mjs tests/swiri-3.8.1-assistant.test.mjs
- Validar 401 sem JWT, 403 para workspace não autorizado e resposta real autenticada do Gemini.
- Verificar ausência de chave no bundle frontend e regressão dos módulos 3.8.0/3.8.1.

## Pendências explícitas
O QA visual continua bloqueando critérios sem evidência: isolamento multi-tenant com contas distintas, maturidade UEBA, integrações inativas, ausência de detecções persistidas e relações do Digital Twin. A outbox de navegador não substitui spool durável do Collector nativo. Backup/restore, pentest, homologação Windows/Linux e revisão LGPD permanecem necessários. Não declarar prontidão comercial.

## Estado
Alterações preparadas para homologação na branch swiri-3.8. Não há merge na branch estável portfoliolimavirtual.

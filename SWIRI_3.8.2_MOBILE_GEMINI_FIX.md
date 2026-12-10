# SWIRI 3.8.2 — Correção mobile e timeout do Gemini

## Diagnóstico comprovado
Os logs do Supabase para a chamada feita em 10/12/2026 às 14:40 (horário de Brasília) registraram POST do swiri-assistant com status 546, duração de 122.216 ms e resposta WORKER_RESOURCE_LIMIT. A chamada excedeu o limite de execução da Edge Function. Não foi apenas uma demora do navegador.

## Correções
- Timeout explícito de 25 segundos para a chamada Gemini, evitando ocupar a Edge Function até o limite do runtime.
- Mensagens distintas para timeout, falha de rede, 429, 503 e erros de autenticação/modelo.
- Redução do limite de saída para 700 tokens para consultas operacionais concisas.
- Interface exibe estado "Consultando…" e restaura o botão ao finalizar; mensagens do provedor incluem status e detalhe sanitizado.
- CSS mobile força fluxo vertical do documento, remove alturas fixas/overflow oculto nos contêineres principais, preserva rolagem vertical e rolagem horizontal localizada nas tabelas.
- Área do assistente ajusta a altura da conversa em telas pequenas e evita largura mínima excessiva.

## Segurança mantida
JWT obrigatório, validação de usuário, workspace autorizado por RLS, segredo Gemini somente no backend e assistente somente leitura.

## Evidência
Supabase function_edge_logs: execução 10/12/2026 17:41:15 UTC, HTTP 546, execution_time_ms 122216, response header WORKER_RESOURCE_LIMIT, função swiri-assistant versão 3.

## Validação pendente
Depois do deploy, testar novamente no navegador móvel. A chamada ao Gemini depende de disponibilidade/latência do provedor; o timeout controlado evita travar a função, mas não garante disponibilidade do Google.

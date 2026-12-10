# SWIRI 3.3 — Inteligência Operacional

## Implementado
- Nova Edge Function autenticada `swiri-intelligence` (JWT obrigatório), versão ativa 4.
- Ação `analyze_behavior`: baseline por ator pseudonimizado + origem + tipo; janela histórica de até 7 dias; mediana e MAD; aquecimento com mínimo de 30 eventos atribuíveis; score 0–100 explicável; persistência idempotente da observação.
- Ação `simulate_impact`: simulação de indisponibilidade hipotética; percorre dependentes transitivos até profundidade 8; detecta ciclos; calcula score ponderado por criticidade, exposição, confiança e peso; somente leitura.
- Interface `Inteligência 3.3`: métricas persistidas, seleção de evento, análise manual, seleção de ativo, simulação, tabela de impacto e formulário de dependências.
- Integração com o ciclo de motores: tenta análise comportamental para cada evento processado; falhas UEBA são contabilizadas separadamente e não interrompem o motor de regras.
- Baseline não é treinado com eventos sem ator identificável: estes ficam sem baseline, evitando agrupar identidades desconhecidas.
- RLS: leitura de perfis/observações por membros do workspace; gravação somente pelo backend privilegiado; RPC de contador público restrita a anon (removida execução para authenticated/service_role); gravação somente pelo backend privilegiado. Dependências: leitura por membros e escrita por owner/admin/analyst.
- Integridade de tenant: chaves estrangeiras compostas impedem associar ativos/eventos de workspaces diferentes.
- QA ampliado para verificar endpoint e tabelas da inteligência.

## Métricas verificáveis
- Contagem de observações comportamentais persistidas.
- Perfis com baseline ativo.
- Observações com score >= 50 para revisão.
- Quantidade de dependências cadastradas.
- Simulação retorna índice de impacto, ativos afetados, profundidade, ciclos e arestas avaliadas.

## Limites e confiabilidade
- UEBA Lite não equivale a UEBA comercial completo: ainda não há rotulagem humana persistida, validação de precisão/recall, detecção de sequência temporal sofisticada nem feedback loop supervisionado.
- O baseline atual é descritivo de frequência por janelas de 10 minutos, limitado aos eventos disponíveis na consulta histórica. Não interpreta intenção nem identidade real.
- Digital Twin Graph é um grafo de dependências e impacto, não réplica sincronizada de infraestrutura física, configuração, estado ou desempenho.
- Simulações só são tão completas quanto o inventário e as relações cadastradas; relações inferidas devem ser tratadas como hipóteses.
- Não há execução automática de resposta nem criação de incidente a partir do score comportamental.
- Para homologação estatística, coletar histórico representativo, rotular uma amostra independente e medir precisão, recall, falsos positivos e tempo de detecção.

## Estado de validação no ambiente conectado
- Estruturas e RLS verificadas no banco.
- Edge Function publicada e ativa, JWT obrigatório.
- Workspace com telemetria observado: 74 eventos GitHub, todos com ator atribuível (1 identidade distinta observada); 1 ativo cadastrado; 0 dependências; 0 observações UEBA persistidas no momento da consulta.
- A execução autenticada ponta a ponta ainda precisa ser realizada no navegador com uma sessão de usuário autorizada. A simulação útil depende de cadastrar dependências reais entre ativos.

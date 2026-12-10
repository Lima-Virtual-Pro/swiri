# SWIRI 3.0 — Estado dos motores e critérios de homologação

Atualizado em 10/12/2026. Este documento descreve o comportamento efetivamente implementado no ciclo de motores da interface, não uma certificação de prontidão de produção.

## Escopo entregue

A tela de Motores de Inteligência agora usa seis estágios com estados derivados da execução e dos dados consultados. Os contadores e percentuais são atualizados durante a execução; não há números fixos de processamento.

| Motor | Comportamento implementado | Limite atual |
|---|---|---|
| Correlação de Eventos | Consulta até 100 eventos recentes do workspace e agrupa por origem e tipo. | Agrupamento exploratório; ainda não correlaciona cadeia de ataque, identidade ou janela temporal avançada. |
| Análise Heurística | Envia cada evento consultado para a Edge Function `swiri-analyze`, que aplica regras habilitadas e persiste detecções. | Limitada às regras determinísticas e aos eventos selecionados; sem inferência probabilística. |
| UEBA | Aparece como indisponível no ciclo. | Baselines por identidade/ativo e detecção de desvio ainda não implementados. |
| Scoring de Risco e Confiança | Atualiza a tela após a sincronização e contabiliza detecções persistidas com score determinístico. | Não recalibra nem valida estatisticamente o score. |
| Playbooks Governados | Consulta playbooks e execuções/propostas registradas. | Proposição e aprovação humanas; não executa comandos externos. |
| Contexto de Impacto / Digital Twin | Consulta o inventário de ativos do workspace. | Não simula dependências, raio de impacto ou topologia; Digital Twin ainda não implementado. |

## Semântica dos estados

- **aguardando:** estágio ainda não executado nesta sessão.
- **executando:** processamento em andamento.
- **concluído:** a operação descrita para aquele estágio terminou.
- **indisponível:** requisito técnico ausente; não houve execução.
- **contexto parcial:** dados consultados, sem execução de automação/simulação.
- **falhou:** houve erro no processamento.

O botão Reiniciar motores limpa somente os indicadores locais da interface. Não remove telemetria, detecções, auditoria, propostas ou outros dados do Supabase.

## Segurança e limites

- A análise continua exigindo sessão autenticada e permissão no workspace.
- O ciclo usa a Edge Function existente `swiri-analyze`; não expõe a chave service-role no navegador.
- A consulta é limitada aos 100 eventos mais recentes para evitar processamento ilimitado em uma única interação.
- Playbooks permanecem em modo manual. Aprovação não equivale à execução.
- UEBA e Digital Twin não devem ser apresentados comercialmente como recursos operacionais até implementação e homologação.
- A interface não substitui monitoramento contínuo: o ciclo é iniciado pelo operador e processa o conjunto consultado naquele momento.

## Homologação pendente

1. Testes ponta a ponta em workspace de staging com eventos controlados.
2. Validar regras, deduplicação e resultados para cada tipo de evento suportado.
3. Implementar baseline e avaliação UEBA com janela histórica, limiares e controle de falsos positivos.
4. Modelar dependências de ativos e validar simulação de impacto antes de chamar o módulo de Digital Twin.
5. Persistir histórico de cada execução do ciclo e métricas por motor.
6. Avaliar fila/worker para execução em lote, retentativas, limites, observabilidade e execução recorrente.
7. Homologar o Collector em hosts reais autorizados.

**Status:** interface e orquestração parcial entregues; análise heurística e ingestão/análise já existentes são reutilizadas. A SWIRI 3.0 ainda não deve ser declarada como plataforma de seis motores plenamente operacionais ou como produto de resposta automática em produção.

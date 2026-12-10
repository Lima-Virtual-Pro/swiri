# SWIRI 3.3 — Equivalência UEBA / Digital Twin

## Estado
Implementação estrutural inicial no Supabase. Não declarar UEBA completo nem Digital Twin completo.

## UEBA Lite Adaptativo
- Perfis por workspace + ator + origem + tipo de evento.
- Estatísticas robustas por janela (mediana/MAD) e estatísticas incrementais (Welford).
- Observações por evento, score 0–100, razões explicáveis.
- Baseline em aquecimento até amostra mínima; não gerar anomalia confirmada sem amostra suficiente.
- Atualizar baseline somente com eventos aceitos como benignos ou após revisão; evitar envenenamento adaptativo.
- Excluir eventos duplicados, inválidos e períodos de incidente confirmado do treinamento.
- Decaimento temporal e janelas de 1h/24h/7d devem ser adicionados no motor de análise.

## Digital Twin Graph
- Ativos existentes em swiri_assets.
- Relações dirigidas em swiri_asset_dependencies: source_asset_id depende de target_asset_id.
- Simulação hipotética deve percorrer dependências com limite de profundidade, detectar ciclos e deduplicar nós.
- Impacto ponderado por criticidade, exposição, confiança da relação e número de ativos alcançados.
- Não executar ações, alterar ativos ou criar incidentes durante simulação.
- Toda relação deve indicar evidência: operator_declared, discovered ou inferred. Inferências não devem ser tratadas como fatos.

## Novas tabelas
- swiri_behavior_profiles: agregados comportamentais por ator.
- swiri_behavior_observations: resultado explicável por evento.
- swiri_asset_dependencies: grafo de dependências.
Todas com RLS habilitada e escopo de workspace.

## Critérios de homologação
1. Baseline mínimo e estado warming.
2. Anomalia reproduzível com conjunto rotulado independente.
3. Falso positivo/falso negativo calculados apenas com rótulos reais.
4. Teste de contaminação do baseline e rollback.
5. Simulação de grafo com ciclos, nós isolados e dependências transitivas.
6. Simulação nunca cria incidentes nem executa playbooks.
7. Isolamento entre workspaces validado com usuários distintos.

## Limites declarados
A estrutura de persistência está implantada. O cálculo adaptativo, a interface de revisão/rotulagem e o simulador de grafo precisam ser conectados ao fluxo de análise e homologados com telemetria real. A estrutura de banco, por si só, não comprova essas capacidades.

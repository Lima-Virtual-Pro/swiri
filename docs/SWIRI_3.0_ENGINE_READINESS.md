# SWIRI 3.1 — Intelligence & Detection Validation

Atualizado em 10/12/2026. Esta versão melhora a rastreabilidade do ciclo analítico e a apresentação móvel. Não representa certificação de segurança nem homologação de produção.

## Entregas

- Painel de diagnóstico apresenta eventos consultados, avaliações de regras, detecções novas e falhas retornadas pelo ciclo.
- Cada resposta de `swiri-analyze` é validada; respostas inválidas e erros são contabilizados como falhas.
- A tela distingue detecções novas retornadas pelo analisador de detecções carregadas após a sincronização.
- Scoring exibe a quantidade de detecções efetivamente carregadas, não a quantidade de eventos analisados.
- A análise heurística informa quantas regras foram avaliadas conforme o campo `evaluated_rules` retornado pelo backend.
- Ajustes de CSS reduzem overflow horizontal no layout dos motores e dos indicadores em dispositivos móveis.

## Como interpretar os indicadores

- **Eventos consultados:** até 100 eventos mais recentes do workspace.
- **Regras avaliadas:** soma de `evaluated_rules` nas respostas do analisador; não é número de regras únicas.
- **Detecções novas:** linhas novas devolvidas em `detections`/ `matches_created` pelo analisador. Repetições idempotentes não devem ser interpretadas como novas detecções.
- **Falhas:** eventos cuja chamada falhou, expirou ou retornou resposta não aceita.
- **Detecções carregadas:** registros visíveis na consulta de detecções após a sincronização. Não equivale a todo o histórico se a consulta da aplicação for limitada.

## Limites conhecidos

1. O endpoint atual `swiri-analyze` v2 retorna `evaluated_rules`, `matches_created` e as linhas novas em `detections`. Não retorna uma contagem de correspondências já existentes; por isso a interface não inventa esse número.
2. Um evento pode ter zero regras aplicáveis por falta de regra habilitada para seu `event_type`, ou por ausência de correspondência de `source_pattern`/ `match_conditions`.
3. A análise continua determinística e baseada nas regras cadastradas.
4. UEBA continua indisponível até existir baseline comportamental e validação.
5. Digital Twin continua parcial: o ciclo consulta ativos, mas não calcula grafo de dependências nem raio de impacto.
6. Playbooks continuam sujeitos a aprovação humana e sem execução de comandos externos.
7. O ciclo é manual e limitado a 100 eventos por execução; não é monitoramento contínuo.
8. A validação estática não substitui teste autenticado ponta a ponta em workspace de staging.

## Homologação recomendada

- Comparar amostra de eventos com regras habilitadas para cada tipo.
- Conferir IDs retornados em `detections` contra a tabela `swiri_detections`.
- Executar novamente a mesma amostra para verificar idempotência: não deve criar duplicatas.
- Confirmar que `evaluated_rules=0` é explicado por ausência de regras compatíveis, não por falha silenciosa.
- Testar no celular em larguras de 360–430 px e em desktop.
- Manter os testes de isolamento multi-workspace em staging separado.

**Status:** melhorias de diagnóstico e responsividade implementadas no frontend; testes reais de integração, UEBA e Digital Twin permanecem pendentes.

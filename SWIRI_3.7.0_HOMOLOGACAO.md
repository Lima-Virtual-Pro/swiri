# SWIRI 3.7.0 — Homologação Evidence-Driven

**Data:** 10/12/2026  
**Produto:** SWIRI — Security Web Intelligent Response Interface  
**Ambiente:** GitHub Pages + Supabase Edge Functions  
**Branch:** `portfoliolimavirtual`

## Escopo implementado

1. Console web atualizado para 3.7.0 e metadado de build incrementado.
2. Novo plano de remediação priorizado na tela QA, calculado com base nas métricas retornadas pelo backend e nos registros carregados do workspace.
3. Motor `swiri-analyze` implantado na versão 12.
4. A validação agrupa nomes de eventos e ações observadas; eventos GitHub `push` e `workflow_dispatch` são identificados como atividade operacional de rotina.
5. Eventos operacionais rotineiros não são convertidos em alertas nem apresentados como cobertura de ameaça. Regras de segurança continuam específicas e exigem seus próprios tipos e condições.
6. O relatório do QA mantém separados testes determinísticos em memória e evidência real persistida.
7. Nenhuma credencial, integração, dependência ou detecção foi criada artificialmente para melhorar os indicadores.

## Evidência de referência observada antes da implantação

- 130 eventos reais no recorte de sete dias, incluindo 128 eventos GitHub de atividade de repositório e dois eventos de integração TI Suporte.
- 128 eventos atribuíveis a um único ator.
- 11 regras habilitadas; seis sem amostra do tipo esperado e cinco com amostra sem correspondência.
- Baseline UEBA: um perfil em aquecimento, nenhum perfil ativo.
- Digital Twin: dois ativos, zero dependências, dois ativos isolados.
- Detecções persistidas: zero.
- Integrações: uma ativa e três pendentes.
- Fixtures determinísticas: 50/50 aprovadas na última execução 3.6.2. Isso valida o contrato lógico dos comparadores, não a eficácia contra ameaças reais.

Esses números são uma fotografia anterior à implantação 3.7.0, não o resultado de uma nova execução autenticada após a implantação. A classificação de eventos rotineiros foi endurecida para grupos mistos: somente grupos compostos integralmente por `push`/`workflow_dispatch` são excluídos da lista de eventos não mapeados; grupos mistos permanecem para revisão.

## Critérios de homologação

A versão 3.7.0 não altera critérios para obter aprovação artificial. O estado permanece bloqueado enquanto faltarem evidências necessárias:

- Provisionamento seguro e recebimento de eventos reais das integrações autorizadas.
- Baseline UEBA distribuída por pelo menos 30 amostras, dois dias ativos, 24 horas e seis buckets ativos de dez minutos.
- Dependências do Digital Twin documentadas e verificáveis.
- Testes controlados de eventos positivos e benignos para regras de segurança.
- Revisão administrativa de isolamento de credenciais e políticas RLS.
- Pentest independente e teste documentado de backup/restauração com RPO/RTO.
- Teste ponta a ponta das rotas de ingestão, análise, aprovação e auditoria.

## Segurança e operação

- JWT permanece obrigatório no `swiri-analyze`.
- Consultas e validações continuam restritas ao workspace autorizado.
- A validação de regras opera em modo somente leitura.
- Nenhuma resposta automática ou comando remoto foi habilitado.
- O score de risco é heurístico e a confiança não calibrada não deve ser interpretada como probabilidade.

## Verificação de plataforma

Os Supabase Advisors do projeto apontaram, no momento da consulta, alertas de configuração de Auth (proteção contra senhas vazadas desabilitada e opções MFA insuficientes), além de achados de desempenho e RLS em outros domínios do mesmo projeto. Esses itens não foram alterados nesta entrega para evitar mudanças colaterais em outros produtos; devem ser tratados em janela de manutenção específica.

## Limitação do teste final desta entrega

O deploy do Edge Function foi confirmado como ativo na versão 11. O teste autenticado completo do fluxo de QA no navegador não foi executado nesta sessão, pois depende da sessão do usuário no frontend. A execução deve ser feita após a publicação/atualização do GitHub Pages, clicando em **Executar QA Evidence-Driven 3.7.0** e conferindo a nova linha no histórico.

**Conclusão:** SWIRI 3.7.0 entregue como release de homologação técnica parcial. Não declarar prontidão comercial integral até que os critérios acima sejam comprovados.

# Governança de Playbooks — SWIRI

## Estado operacional

Os playbooks do SWIRI permanecem em **modo manual**. A plataforma registra propostas e decisões, mas não executa comandos, scripts, contenções, alterações de endpoint ou ações em serviços externos.

## Fluxo de aprovação

1. Um usuário com papel `owner`, `admin` ou `analyst` pode propor um playbook habilitado no próprio workspace.
2. A proposta registra o snapshot das etapas, o incidente relacionado (quando informado), o proponente e o modo `manual_only`.
3. Usuários autenticados com papel `owner` ou `admin` no workspace podem aprovar ou rejeitar, inclusive quando forem os próprios proponentes.
4. A interface apresenta os botões de decisão para propostas pendentes; a autorização é sempre revalidada no servidor.
5. A decisão é registrada em auditoria. Aprovar significa apenas autorizar o roteiro para revisão/execução humana fora do sistema; não dispara automação.

## Controles técnicos

- Autenticação JWT obrigatória na Edge Function `swiri-ops`.
- Autorização validada no servidor com base no workspace e no papel do usuário.
- A consulta da execução é limitada pelo `workspace_id`.
- A atualização só ocorre quando o estado ainda é `proposed`, evitando decisões concorrentes sobre uma proposta já alterada.
- A função mantém `execution_mode = manual_only` ao registrar a decisão.
- A aprovação pelo próprio proponente é permitida para simplificar o fluxo, mas somente para `owner`/`admin` autenticado; perfis `analyst` não podem decidir.
- O snapshot do roteiro é preservado em `step_snapshot`.
- A proposta aceita uma `idempotency_key` de até 128 caracteres. A chave é única por workspace, protegida por índice único parcial no banco.
- Repetições da mesma solicitação, com a mesma chave, workspace, playbook, incidente e proponente, retornam a proposta original sem criar nova execução.
- Reutilizar a mesma chave para conteúdo ou proponente diferente retorna conflito HTTP 409. A restrição no banco também protege contra requisições concorrentes.

## QA automatizado

A suíte `tests/test_swiri_ops_contract.py` verifica os contratos documentais e as migrações de governança/idempotência/contador. Ela é executada pelo workflow de QA do Collector, que descobre os testes Python em `tests/`.

**Limite importante:** esses testes são verificações estáticas de contrato. Não simulam JWT, não chamam a Edge Function e não comprovam isolamento real entre workspaces. Testes autenticados e concorrentes exigem ambiente de staging isolado, usuários de teste e dados descartáveis.

## Limites e homologação pendente

Este controle não substitui teste de isolamento com contas reais, revisão independente de segurança ou teste de recuperação de backup. Não há executor de comandos habilitado. Antes de qualquer automação futura, será necessário projeto separado de executor com catálogo fechado de ações, validação de parâmetros, idempotência persistente para cada ação, limites de escopo, trilha de auditoria, aprovação independente e mecanismo de interrupção.

## Versão

- Edge Function: `swiri-ops` v4 (JWT obrigatório).
- Alterações: fluxo normal de aprovação para `owner`/`admin`, inclusive autoaprovação; idempotência por workspace; execução continua exclusivamente manual.

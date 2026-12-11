# SWIRI 3.8.4 — Release Candidate | Workspace Authorization

**Copyright © 2026 Nailson Lima**  
**Contato:** onsite.limavirtual@gmail.com

Plataforma web de operações de segurança cibernética da Lima Virtual. Esta versão consolida a remediação orientada por evidências, com classificação de atividade operacional e plano de ação derivado do QA. O SWIRI combina ingestão autenticada de telemetria, inventário de ativos, correlação determinística baseada em regras, gestão de incidentes, decisões auditáveis e playbooks controlados.

> **Estado atual:** núcleo backend e console web integrados. A prontidão para operação com fontes reais depende de testes ponta a ponta, homologação do agente nos sistemas operacionais suportados e definição de obrigações operacionais e contratuais. Não há execução automática de comandos em endpoints, firewalls, identidades ou serviços externos.


## SWIRI 3.8.4 — Release Candidate

- No pacote-fonte local, console e Assistente estão identificados como 3.8.4; build frontend `2026.12.10.384`. O frontend público do branch ainda não foi sincronizado com o pacote completo.
- Edge Function `swiri-assistant` ativa v14 (`verify_jwt=true)); autorização por proprietário ou membro explícito e consultas sob JWT/RLS.
- Migração RLS aplicada: seis políticas corrigidas em três tabelas SWIRI, sem ampliação de permissões.
- Testes locais: 36 Node.js e 50 Python aprovados; testes transacionais de isolamento RLS com contexto JWT simulado aprovados. O teste HTTP com duas sessões reais continua pendente.
- **Classificação:** piloto controlado; não homologado como produto comercial final. Permanecem pendentes teste HTTP com duas sessões reais, pentest independente, ingestão em hosts Windows/Linux, backup/restauração em staging, carga, DPA/retenção e contratos/SLA.
- Consulte [Relatório de validação 3.8.4](SWIRI_3.8.4_RELEASE_CANDIDATE.md) e [Matriz de prontidão comercial](docs/COMMERCIAL_READINESS.md).


## SWIRI 3.8.4 — Release Candidate

- Console e Assistente identificados como 3.8.4; build frontend `2026.12.10.384`.
- Edge Function `swiri-assistant` ativa v14 (`verify_jwt=true)); autorização por proprietário ou membro explícito e consultas sob JWT/RLS.
- Migração RLS aplicada: seis políticas corrigidas em três tabelas SWIRI, sem ampliação de permissões.
- Testes locais: 36 Node.js e 50 Python aprovados; testes transacionais de isolamento RLS com contexto JWT simulado aprovados. O teste HTTP com duas sessões reais continua pendente.
- **Classificação:** piloto controlado; não homologado como produto comercial final. Permanecem pendentes teste HTTP com duas sessões reais, pentest independente, ingestão em hosts Windows/Linux, backup/restauração em staging, carga, DPA/retenção e contratos/SLA.
- Consulte [Relatório de validação 3.8.4](SWIRI_3.8.4_RELEASE_CANDIDATE.md) e [Matriz de prontidão comercial](docs/COMMERCIAL_READINESS.md).

## Documentos e governança

- [Termos de Uso](termos.html)
- [Política de Privacidade](privacidade.html)
- [Relatório de auditoria técnica e pendências](AUDITORIA_TECNICA_E_COMERCIAL.md)
- [Runbook de backup e recuperação](docs/BACKUP_RECOVERY_RUNBOOK.md)

Os documentos são informativos e devem ser conferidos contra a identidade jurídica do fornecedor, os contratos dos provedores, os fluxos reais de dados e o modelo comercial antes da contratação.

## Base funcional histórica 3.7.0 — homologação

- Console web versionado como 3.7.0, com plano de remediação dinâmico no painel QA.
- Motor `swiri-analyze` versão implantada 12: grupos de eventos identificam `push` e `workflow_dispatch` do GitHub como atividade operacional, sem tratá-los como incidentes nem contabilizá-los como eventos de segurança não mapeados.
- Regras específicas de segurança permanecem restritas a tipos e condições próprios; não foi criada regra genérica para forçar correspondências.
- Baseline UEBA, dependências do Digital Twin, fontes pendentes e detecções sem evidência permanecem como bloqueios explícitos.
- [Notas de versão e critérios de homologação 3.7.0](SWIRI_3.7.0_HOMOLOGACAO.md).

**Estado da base histórica:** homologação técnica parcial. A aprovação comercial depende de evidências reais de fontes adicionais, baseline madura, grafo verificado, detecções positivas/benignas controladas, pentest, backup/restauração e revisão administrativa de segurança.

## Arquitetura implantada

- **Frontend:** GitHub Pages, arquivo `index.html`, branch `portfoliolimavirtual`.
- **Identidade e dados:** Supabase Auth + PostgreSQL, com RLS e isolamento por workspace.
- **API de operações:** `swiri-api` — workspace, dashboard, incidentes, propostas de ação e decisões.
- **Análise:** `swiri-analyze` — avaliação autenticada de eventos persistidos e detecções por regras; `swiri-intelligence` — UEBA Lite 2 e Digital Twin Graph.
- **Playbooks:** `swiri-ops` — proposta e decisão de execuções, sempre em modo `manual_only`.
- **Ingestão externa:** `swiri-ingest` — provisionamento/revogação de tokens e recebimento de eventos via webhook.

O banco utiliza tabelas com prefixo `swiri_` para manter o domínio separado de outros produtos no mesmo projeto Supabase.

## Capacidades do SWIRI 2.0

1. Workspaces e papéis: owner, admin, analyst e viewer.
2. Inventário de ativos com criticidade, ambiente e exposição à internet.
3. Registro de integrações com estado explícito (pendente, ativa, degradada, desabilitada ou erro).
4. Tokens de integração gerados sob autorização owner/admin; somente o hash é persistido.
5. Limite de ingestão por credencial: 60 requisições por minuto.
6. Tamanho máximo do evento: 256 KB; janela de evento: até 90 dias, com tolerância de 5 minutos no futuro.
7. Deduplicação por `workspace_id + source + external_event_id`.
8. Regras de detecção com correspondência JSON, versão, severidade e score.
9. Ajuste contextual do risco por criticidade e exposição do ativo.
10. Incidentes, propostas de ação, decisões e trilha de auditoria com hash encadeado.
11. Playbooks com aprovação humana e registro do resultado/decisão.
12. QA de prontidão com histórico por workspace.

## SWIRI 3.6 — Evidence-Driven Intelligence

### Cobertura real por regra
A ação autenticada `swiri-analyze` / `validate_rules` executa uma análise somente leitura dos últimos 7 dias, limitada a 500 eventos, regras e fontes. Para cada regra habilitada retorna:
- definição válida, versão, tipo de evento e filtro de origem;
- quatro fixtures em memória: payload positivo, payload negativo, tipo de evento incorreto e origem incorreta;
- quantidade de amostras reais compatíveis, correspondências observadas, fontes distintas, data da amostra mais recente e taxa de correspondência observada;
- estado `no_real_sample`, `sample_without_match` ou `observed_match`.

Fixtures sintéticas nunca são inseridas no banco. Eventos explicitamente marcados como sintéticos (`__swiri_test`, `swiri_test`, `synthetic`, `test_mode`, `is_synthetic`, `test_event`, `evidence_class=synthetic/test/fixture` ou origem `swiri-test:`; flags booleanos e strings `true`/`1` também são reconhecidos) são excluídos da cobertura real.

### Integridade das regras
Condições vazias ou vacuosas (objeto vazio, arrays vazios ou objetos aninhados vazios) são rejeitadas na validação. Testes negativos não podem ser contabilizados como aprovados se a condição não for efetivamente negada.

### Prontidão UEBA e Digital Twin
O resultado inclui contagem de eventos reais atribuíveis, atores distintos, distribuição de baselines (`active`, `warming`, `stale`), ativos ligados/isolados, relações sem evidência suficiente e status das detecções. Os limites da baseline atual são 30 eventos atribuídos, 24 horas de intervalo, 2 dias ativos e 6 buckets ativos de 10 minutos. Um perfil em aquecimento não deve ser interpretado como score confiável.

### Relatório e histórico
O QA persiste o resumo detalhado de validação no campo `environment.evidence_validation` de `swiri_qa_runs`. Os relatórios JSON incluem cobertura por regra, eventos reais/sintéticos excluídos, estado UEBA, grafo e detecções não calibradas. A média de confiança do dashboard considera somente registros explicitamente marcados como calibrados; placeholders provisórios são omitidos.

### Limites científicos e operacionais
- Correspondência observada não é recall, precisão ou eficácia contra ataques.
- Sem conjunto rotulado e revisado por analista, não existe calibração de probabilidade.
- Fixtures sintéticas demonstram o comportamento do comparador, não a capacidade de detectar incidentes reais.
- Eventos sem ator identificável não alimentam a baseline UEBA.
- Relações do Digital Twin precisam de fonte e confirmação; simulação sem grafo é inconclusiva.
- Nenhuma resposta automática ou execução remota é habilitada por esta versão.

### Testes de contrato
Executar:
```bash
node --test tests/swiri-rule-engine-contract.test.mjs
```
A suíte verifica as 11 regras, fixtures positivas/negativas, isolamento por origem e tipo de evento, exclusão de eventos sintéticos e rejeição de condições vazias. Ela não substitui QA autenticado no workspace nem validação de fontes reais.

## SWIRI 3.6 — Reliability & Intelligence Validation

### QA com bloqueios explícitos
O QA 3.5 diferencia `passed`, `failed` e `blocked`. Verificações não executadas ou sem evidência positiva não são contadas como aprovação. O histórico persiste aprovados, falhas, bloqueios e evidências por verificação.

### Validação de regras sem escrita
A Edge Function autenticada `swiri-analyze` oferece a ação `validate_rules`, restrita a owner/admin/analyst do workspace. O modo `read_only_dry_run`:
- executa fixtures positivas e negativas do comparador;
- valida a estrutura das regras habilitadas;
- mede amostras dos últimos 7 dias (máximo 500 eventos);
- informa regras sem amostra, regras com amostra sem correspondência e grupos de eventos sem regra correspondente;
- não grava detecções, incidentes ou ações.

Fixtures sintéticas validam o comparador, não comprovam eficácia contra ataques reais. Eventos positivos controlados e autorizados continuam necessários para medir falsos positivos, falsos negativos, precisão, recall e latência.

### Contador público protegido
O contador público não chama mais a função SECURITY DEFINER diretamente do navegador. A chamada passa pela Edge Function `swiri-public`, com limite atômico de 30 requisições por minuto por IP. O IP é usado apenas para gerar hash com segredo do servidor e não é persistido em texto claro. A função RPC interna de incremento agora é executável somente por `service_role`.

### Credenciais e RLS
`swiri_integration_credentials` permanece inacessível aos papéis `anon` e `authenticated`; política explícita de negação e privilégios restritos documentam esse isolamento. O acesso de integração é realizado apenas no backend com `service_role`. Tabelas internas do contador também negam acesso direto ao cliente.

### Índices de integridade/performance
Foram adicionados índices nas chaves estrangeiras usadas pelo grafo de dependências e pela associação das observações UEBA aos eventos.

### Semântica dos scores

O score de risco é um índice determinístico de priorização (score-base da regra + contexto do ativo), não uma probabilidade de ataque. O campo numérico de confiança de novas detecções usa valor neutro provisório 0,5 e registra `confidence_status=uncalibrated` e a nota explicativa na evidência. Não interpretar esse campo como 50% de probabilidade. A calibração exige conjunto rotulado, métricas por fonte e validação independente.

### Alertas remanescentes de configuração Auth

A auditoria Supabase ainda aponta dois alertas de configuração do projeto: proteção contra senhas vazadas desabilitada e opções de MFA insuficientes. Não alterei esses controles automaticamente porque habilitar/enforçar MFA pode mudar o fluxo de login e exigir preparação dos usuários. O responsável pelo projeto deve habilitar proteção contra senhas comprometidas e configurar fatores MFA adequados; a política de exigência deve ser planejada antes de impor MFA a todos os usuários.

### Critérios de homologação
- Não declarar QA aprovado se houver qualquer bloqueio.
- Não interpretar ausência de detecção como ausência de ameaça.
- Não interpretar score de risco como probabilidade calibrada.
- Não habilitar resposta autônoma sem testes de segurança, reversibilidade, aprovação e auditoria.
- Não declarar cobertura completa sem eventos de teste positivos e negativos para cada fonte e regra.

### Testes locais de contrato
Executar com Node.js:
```bash
node --test tests/swiri-rule-engine-contract.test.mjs
```
A suíte cobre as 11 regras configuradas, cenários positivos/negativos, rejeição de push rotineiro e filtros de origem/tipo de evento. É uma verificação do contrato lógico; a homologação de produção depende também do QA autenticado no workspace.

## UEBA Lite 2 — qualidade da baseline

A baseline comportamental é calculada por workspace, ator pseudonimizado, origem e tipo de evento. A versão 2 evita considerar uma amostra curta como comportamento normal: exige simultaneamente **30 eventos atribuídos, 24 horas de histórico, 2 dias ativos e 6 intervalos ativos de 10 minutos**. Até cumprir todos os critérios, o perfil permanece em aquecimento e o score de anomalia é zero/não interpretável; isso não significa risco zero nem comportamento benigno.

A mediana e o desvio absoluto mediano (MAD) são calculados sobre intervalos de 10 minutos com atividade, evitando que centenas de intervalos vazios reduzam artificialmente a referência. Eventos sem ator identificável não são misturados a perfis de usuários. A ingestão atualiza o perfil no backend; a análise autenticada grava a observação correspondente. Nenhum rótulo benigno é atribuído automaticamente.

## Regras de GitHub no workspace principal

Foram adicionadas regras específicas para alertas de secret scanning, code scanning, vulnerabilidades de dependências, alteração de repositório para público e remoção de branch. Um push comum não gera alerta por si só. A regra de remoção de branch exige confirmação de mudança planejada. O mapeamento depende de o conector entregar o campo `payload.event_name` conforme esperado; validar com eventos reais antes de tratar a cobertura como completa.

## Relatório operacional 2.0

O relatório de apoio à decisão acrescenta maturidade da baseline, amostra, dias ativos, duração do histórico, cobertura de regras por tipo de evento, dependências cadastradas e recomendações priorizadas. A exportação permanece limitada aos registros carregados na sessão/workspace; não é laudo, certificação nem histórico integral.

## Ingestão de telemetria

### Provisionar uma fonte

1. Entre no SWIRI.
2. Abra **Integrações e Telemetria** e registre uma fonte.
3. Clique em **Gerar token**. Somente owner/admin pode emitir credenciais.
4. Copie o token imediatamente e guarde-o em um cofre de segredos. O token completo é exibido uma única vez; o banco armazena somente SHA-256.
5. Configure o sistema de origem para enviar eventos ao endpoint exibido no console:

```
POST https://xacuawtdrdqjoyxmkykg.supabase.co/functions/v1/swiri-ingest/event
Authorization: Bearer <TOKEN_DA_INTEGRACAO>
Content-Type: application/json
```

### Contrato do evento

```json
{
  "event_type": "identity.anomaly",
  "severity": "high",
  "external_event_id": "evt-2026-000001",
  "observed_at": "2026-12-09T19:00:00Z",
  "payload": {
    "risk_indicator": "suspicious",
    "asset_key": "host-001",
    "principal": "service-account"
  }
}
```

Campos:
- `event_type`: obrigatório; deve corresponder ao tipo configurado na regra.
- `severity`: `low`, `medium`, `high` ou `critical`.
- `external_event_id`: recomendado para idempotência/deduplicação.
- `observed_at`: ISO 8601; padrão é o momento de recebimento.
- `payload`: objeto JSON do evento. Evite inserir segredos, tokens, senhas ou dados pessoais desnecessários.
- `source`: definido pelo servidor com o provedor registrado na integração; o cliente não pode falsificar essa origem.

A ingestão persiste o evento e executa a avaliação das regras ativas. A resposta informa quantas regras foram avaliadas e quantas detecções foram criadas.

### Regras iniciais

As regras são criadas desativadas e exigem mapeamento/validação antes da ativação:

| Tipo de evento | Objetivo |
|---|---|
| `identity.anomaly` | Anomalia de identidade, sessão ou token |
| `cloud.credential_use` | Uso suspeito de credencial em nuvem |
| `endpoint.ransomware_indicator` | Indicadores comportamentais de ransomware |
| `supply_chain.package_alert` | Alerta de dependência ou cadeia de suprimentos |
| `ai.prompt_injection` | Possível prompt injection em agente/aplicação de IA |
| `privilege.escalation` | Escalada de privilégio |

A condição inicial do catálogo procura `payload.risk_indicator = "suspicious"`. Ajuste as condições ao formato real de cada fonte. Uma regra habilitada sem mapeamento adequado pode gerar falsos positivos ou deixar de reconhecer eventos.

Para contextualizar risco, envie `payload.asset_key` correspondente ao identificador cadastrado em **Ativos**.

### Revogar credencial

Na tela de integrações, owner/admin pode revogar o token. A revogação invalida imediatamente a credencial no endpoint de ingestão.

## Aprovações e execução

- Propostas de ação exigem decisão de owner/admin.
- Playbooks geram snapshots de etapas e exigem decisão humana.
- Aprovar uma ação ou playbook **não executa comandos externos**.
- O modo de execução permanece `manual_only`.
- Integração futura com EDR, SIEM, firewall ou IAM deve incluir allowlists, escopo mínimo, idempotência, timeouts, validação de destino, rollback e aprovação reforçada.

## Segurança e privacidade

- JWT obrigatório nas funções de console, análise e operações.
- O endpoint de ingestão usa token próprio, gerado com entropia criptográfica; o token completo não é persistido.
- RLS ativo nas tabelas SWIRI; credenciais de integração sem leitura por anon/authenticated.
- Segredos de serviço permanecem no ambiente Supabase, nunca no frontend.
- Limites de tamanho, janela temporal e taxa reduzem abuso do endpoint.
- Não envie segredos ou conteúdo pessoal sem necessidade operacional.
- Hash encadeado é evidência de integridade, mas não substitui backup externo imutável, retenção e recuperação testada.

## QA e limites conhecidos

Verificações técnicas já realizadas:
- Confirmação de tabelas, RLS, políticas e índices.
- Confirmação de funções implantadas e JWT obrigatório onde aplicável.
- Teste isolado de criação de workspace e catálogo padrão (6 regras e 4 playbooks), com remoção do workspace temporário.
- Verificação de ausência de achados críticos pelo advisor de segurança no momento da consulta.
- Verificação sintática do JavaScript do frontend e remoção dos dados/ações simulados.

Pendências para homologação profissional:
- Configurar pelo menos uma fonte real e concluir ingestão ponta a ponta.
- Validar mapeamento de eventos, falsos positivos e cobertura com dados representativos.
- Homologar o SWIRI Collector em hosts Windows e Linux reais; conectores de terceiros permanecem opcionais e não são pré-requisito do produto.
- Testar permissões com contas reais de owner/admin/analyst/viewer.
- Testar recuperação, backup externo imutável, RTO/RPO e resposta a falhas.
- Habilitar MFA adicional e proteção contra senhas vazadas no projeto Supabase compartilhado após avaliar impacto nos demais produtos.
- Realizar pentest independente, revisão LGPD e validação de carga antes de produção crítica.

## Operação

A URL de ingestão é gerada pelo console. O painel utiliza o projeto Supabase da Lima Virtual; não publique chaves secretas nem compartilhe tokens de integração em issues, commits ou mensagens.

Contato: onsite.limavirtual@gmail.com



## Copyright e contato

Copyright © 2026 Nailson Lima. Todos os direitos reservados sobre os materiais originais do projeto, ressalvadas as licenças de componentes de terceiros. Contato: onsite.limavirtual@gmail.com.

## Agente próprio SWIRI Collector

O SWIRI oferece um agente próprio piloto para Windows e Linux, independente de Wazuh ou SIEM externo. A versão 0.1.0 coleta eventos selecionados do Windows Security Event Log e journald, normaliza e envia pelo endpoint genérico autenticado `/functions/v1/swiri-ingest/event`. Quando nenhuma regra personalizada corresponder, o backend cria uma detecção-base com score determinístico (25/45/70/85 conforme severidade), ajustado pela criticidade e exposição do ativo; o valor não representa probabilidade calibrada.

- Código: [collector/swiri_collector.py](collector/swiri_collector.py)
- Instalação e configuração: [collector/README.md](collector/README.md)
- O agente não executa comandos remotos e não envia logs completos por padrão.
- A versão atual é piloto técnico, sem fila local durável, serviço instalável ou homologação em hosts reais. Não declarar produção antes dos testes de campo.

## SWIRI 3.6.1 — Stabilization & Evidence Remediation

- Frontend build: `2026.12.10.14`.
- `swiri-analyze`: version 10, active, JWT required.
- Evidence engine: `SWIRI Evidence Validation 1.2`.
- Rule diagnostics now distinguish: no matching event type, source-pattern mismatch, missing payload fields, value mismatch and observed match.
- Per-rule diagnostics return field paths and counts only; event payload values, secrets and personal data are not exposed.
- QA history records engine version and full read-only evidence result in `swiri_qa_runs.environment.evidence_validation`.
- Report schema updated to 3.3 with counts for missing samples, source mismatches, missing fields and value mismatches.
- Contract tests cover source mismatch, missing field, wrong value and observed match.
- GitHub Actions runs the deterministic contract suite on changes and on demand.

The evidence query remains read-only and scoped to the authenticated workspace. It does not modify detection rules, generate telemetry, change UEBA baselines or create Digital Twin dependencies. QA must remain blocked where real evidence is absent. A passing contract suite is not proof of detection effectiveness or production readiness.

## Snapshot de implantação 3.6.1

- Frontend: build `2026.12.10.13` no GitHub Pages.
- `swiri-analyze`: versão 10, ativa, JWT obrigatório.
- `swiri-ingest`: versão 12, ativa; autenticação própria por credencial de integração.
- `swiri-intelligence`: versão 5, ativa, JWT obrigatório.
- `swiri-public`: versão 1, ativa; autenticação própria e limitação de requisições.
- Nenhuma migração DDL foi necessária para 3.6; o pacote de evidências usa `swiri_qa_runs.environment` já existente.

A implantação do backend e a atualização do repositório foram verificadas. O teste autenticado completo de `validate_rules` deve ser executado no console com usuário e workspace autorizados; não se declara sucesso de execução ponta a ponta antes dessa etapa.


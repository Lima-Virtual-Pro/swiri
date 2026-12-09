# Conector nativo Wazuh → SWIRI

**Estado:** adaptador implementado no SWIRI; homologação ponta a ponta depende de um Wazuh Manager acessível e de um workspace SWIRI com a integração cadastrada.

## Fluxo

1. Wazuh Manager gera alertas e aplica as regras do seu ruleset.
2. O módulo Integrator chama o script `custom-swiri`.
3. O script encaminha somente campos selecionados em JSON por HTTPS.
4. `swiri-ingest/wazuh` autentica o token da integração, valida e normaliza o alerta.
5. O SWIRI persiste o evento como `wazuh.alert`, aplica deduplicação e executa o motor de análise.
6. Se nenhuma regra SWIRI personalizada corresponder, cria uma detecção-base a partir do nível do Wazuh e do contexto cadastrado do ativo.

Não há execução remota, Active Response, bloqueio de endpoint nem alteração de configuração do Wazuh pelo SWIRI.

## Preparação no SWIRI

1. Entre no SWIRI e selecione o workspace correto.
2. Em **Integrações**, registre uma fonte com provedor **Wazuh**, modo **Webhook** e um nome identificável.
3. Clique em **Gerar token**. O token é exibido uma única vez; armazene-o em um cofre de segredos.
4. Copie o endpoint Wazuh mostrado no modal.

## Instalação no Wazuh Manager (Linux)

Baixe o script com o mesmo nome definido em `ossec.conf`:

```bash
curl -fsSL "https://raw.githubusercontent.com/onsitelimavirtual/swiri/portfoliolimavirtual/integrations/wazuh/custom-swiri" \
  -o /var/ossec/integrations/custom-swiri
chown root:wazuh /var/ossec/integrations/custom-swiri
chmod 750 /var/ossec/integrations/custom-swiri
```

Adicione dentro do bloco `<ossec_config>` em `/var/ossec/etc/ossec.conf`:

```xml
<integration>
  <name>custom-swiri</name>
  <hook_url>https://xacuawtdrdqjoyxmkykg.supabase.co/functions/v1/swiri-ingest/wazuh</hook_url>
  <api_key>COLE_AQUI_O_TOKEN_SWIRI</api_key>
  <alert_format>json</alert_format>
  <level>5</level>
</integration>
```

O filtro `level=5` encaminha alertas de nível 5 ou superior. Ajuste o limiar conforme o volume e a política do ambiente. Evite encaminhar todos os eventos sem avaliar capacidade, custo e dados pessoais.

Valide a sintaxe/configuração conforme o procedimento operacional da sua versão Wazuh e reinicie o manager:

```bash
systemctl restart wazuh-manager
```

## Mapeamento e classificação

| Campo Wazuh | Campo SWIRI |
|---|---|
| `id` | `external_event_id` para deduplicação |
| `timestamp` | `observed_at` |
| `rule.id` | `payload.wazuh.rule.id` |
| `rule.level` | `severity` e `payload.wazuh.rule.level` |
| `rule.description` | título da detecção-base |
| `rule.groups` | `payload.wazuh.rule.groups` |
| `agent.id` | `payload.asset_key` e `payload.wazuh.agent.id` |
| `agent.name`, `agent.ip` | `payload.wazuh.agent` |
| `manager.name`, `decoder.name`, `location` | `payload.wazuh` |
| `data`, `syscheck` | evidências normalizadas em `payload.wazuh` |

Classificação usada pelo adaptador: níveis 0–4 = baixo; 5–8 = médio; 9–11 = alto; 12–15 = crítico. A pontuação-base SWIRI é 25, 45, 70 e 85, respectivamente, antes dos bônus de criticidade do ativo (+0/5/12/20) e exposição à internet (+10), limitada a 100. É um índice determinístico de priorização, não uma probabilidade calibrada.

Cadastre os ativos no SWIRI usando como identificador a mesma chave do agente Wazuh (normalmente `agent.id`; o agente manager `000` usa o nome do agente). Isso habilita a contextualização por criticidade e exposição.

## Segurança e operação

- O token SWIRI é enviado no cabeçalho `Authorization: Bearer`; nunca o inclua em repositório, ticket ou log.
- O banco armazena somente o hash do token; revogue e emita outro se houver exposição.
- O endpoint aceita payloads até 256 KB, aplica limite de 60 requisições/minuto por credencial e aceita timestamps até 90 dias no passado, com tolerância de 5 minutos no futuro.
- O script não encaminha `full_log`; isso reduz exposição de dados e tamanho do payload. `data` e `syscheck` ainda podem conter informações sensíveis e devem ser avaliados segundo LGPD e política interna.
- Eventos repetidos com o mesmo `id` são deduplicados.
- O SWIRI não controla o Wazuh nem executa ações nos endpoints. Respostas permanecem em aprovação humana/manual.

## Teste controlado

1. Confirme que a integração aparece como ativa após gerar a credencial.
2. Confirme no Wazuh Manager que o integrator executa `custom-swiri`.
3. Gere um alerta de teste não destrutivo com nível 5 ou superior.
4. Verifique em SWIRI: último evento, telemetria, detecção e evidência.
5. Reenvie o mesmo alerta e confirme que a resposta indica duplicidade, sem criar outro evento.
6. Revogue a credencial e confirme que novas requisições são recusadas.

A homologação real exige execução destes passos em um Wazuh Manager de teste e conferência dos registros resultantes no workspace correto.

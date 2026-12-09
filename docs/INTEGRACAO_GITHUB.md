# Integração GitHub → SWIRI por GitHub Actions

## O que funciona

O endpoint genérico de ingestão do SWIRI recebe eventos JSON normalizados e autenticados por `Authorization: Bearer`. Um workflow do GitHub Actions pode encaminhar eventos de repositório para esse endpoint usando secrets do próprio GitHub.

## O que não funciona diretamente

O recurso nativo **GitHub Webhooks → SWIRI** não está implementado de forma direta. Webhooks do GitHub autenticam entregas com `X-Hub-Signature-256` (segredo HMAC), enquanto o endpoint atual do SWIRI exige um token Bearer de integração. Não cole o token SWIRI no campo de segredo de webhook do GitHub esperando que os protocolos sejam equivalentes.

## Configuração recomendada

1. No SWIRI, cadastre uma fonte com provedor **Webhook genérico**, nome exclusivo, modo **Webhook**.
2. Gere a credencial dessa integração e copie o token uma única vez.
3. Copie `examples/github-actions-swiri.yml` para `.github/workflows/swiri-forward.yml` no repositório que deseja monitorar.
4. No repositório GitHub de origem, abra **Settings → Secrets and variables → Actions** e crie:
   - `SWIRI_INGEST_URL`: URL de ingestão exibida pelo SWIRI.
   - `SWIRI_INGEST_TOKEN`: token da integração, nunca commitado no código.
5. Ajuste os eventos monitorados no bloco `on:` conforme sua política.
6. Execute o workflow e confirme no SWIRI o recebimento da telemetria e o campo **Último evento** da fonte.

O exemplo encaminha metadados mínimos de push, issues, pull requests e conclusão de workflow. Ele não envia o diff nem o conteúdo integral dos arquivos. A severidade inicial é baixa e deve ser ajustada apenas com uma regra de classificação aprovada.

## Limites e segurança

- Cada execução usa um identificador externo idempotente derivado de repositório, run e tentativa.
- O token fica armazenado como GitHub Actions Secret e deve ser revogado no SWIRI quando houver suspeita de exposição.
- O endpoint SWIRI aplica autenticação de token, limite por credencial e deduplicação por identificador externo.
- A integração registra telemetria. Não equivale a um scanner de código, análise de dependências ou detector de secrets.
- O modo **Polling** ainda não possui adaptador implementado.
- A integração **Webhook** é o envio HTTP autenticado de JSON normalizado; não é um receptor compatível com a assinatura nativa de webhook GitHub.

# Integração GitHub → SWIRI por GitHub Actions

## O que funciona

O endpoint genérico de ingestão do SWIRI recebe eventos JSON normalizados e autenticados por `Authorization: Bearer`. Um workflow do GitHub Actions pode encaminhar eventos de repositório para esse endpoint usando uma Actions Variable para a URL pública e um Actions Secret para o token.

## O que não funciona diretamente

O recurso nativo **GitHub Webhooks → SWIRI** não está implementado de forma direta. Webhooks do GitHub autenticam entregas com `X-Hub-Signature-256` (segredo HMAC), enquanto o endpoint atual do SWIRI exige um token Bearer de integração. Não cole o token SWIRI no campo de segredo de webhook do GitHub esperando que os protocolos sejam equivalentes.

## Estado da implantação no repositório SWIRI

O workflow operacional está em `.github/workflows/swiri-github-telemetry.yml`. Ele observa pushes na branch `portfoliolimavirtual`, abertura/edição/fechamento/reabertura de issues e pull requests. Também permite execução manual.

O workflow não transmite nada até que a Actions Variable `SWIRI_INGEST_URL` e o Actions Secret `SWIRI_INGEST_TOKEN` estejam configurados. Sem eles, a execução termina com aviso, sem falhar nem expor credenciais. Pull requests originados de forks são ignorados para não disponibilizar secrets a código não confiável.

## Configuração recomendada

1. No SWIRI, cadastre uma fonte com provedor **Webhook genérico**, nome exclusivo, modo **Webhook**.
2. Gere a credencial dessa integração e copie o token uma única vez.
3. Para o próprio repositório SWIRI, o workflow já está instalado em `.github/workflows/swiri-github-telemetry.yml`. Em outro repositório, copie `examples/github-actions-swiri.yml` para `.github/workflows/swiri-forward.yml`.
4. No repositório GitHub de origem, abra **Settings → Secrets and variables → Actions** e crie:
   - Em **Variables**, crie `SWIRI_INGEST_URL`: `https://xacuawtdrdqjoyxmkykg.supabase.co/functions/v1/swiri-ingest/event` (URL do endpoint; não é segredo).
   - Em **Secrets**, crie `SWIRI_INGEST_TOKEN`: token da integração, nunca commitado no código.
5. Ajuste os eventos monitorados no bloco `on:` conforme sua política.
6. No GitHub, abra **Actions → SWIRI GitHub Telemetry → Run workflow** para enviar o primeiro evento de conectividade. Depois, faça um push na branch monitorada ou abra uma issue para validar eventos reais.
7. Confirme no SWIRI o recebimento da telemetria, o campo **Último evento** da fonte e o evento persistido no workspace correto.

O exemplo encaminha metadados mínimos de push, issues, pull requests e conclusão de workflow. Ele não envia o diff nem o conteúdo integral dos arquivos. A severidade inicial é baixa e deve ser ajustada apenas com uma regra de classificação aprovada.

## Limites e segurança

- Cada execução usa um identificador externo idempotente derivado de repositório, run e tentativa.
- A URL fica em GitHub Actions Variable (`vars.SWIRI_INGEST_URL`); o token fica em GitHub Actions Secret (`secrets.SWIRI_INGEST_TOKEN`) e deve ser revogado no SWIRI quando houver suspeita de exposição.
- O endpoint SWIRI aplica autenticação de token, limite por credencial e deduplicação por identificador externo.
- A integração registra telemetria. Não equivale a um scanner de código, análise de dependências ou detector de secrets.
- O modo **Polling** ainda não possui adaptador implementado.
- A integração **Webhook** é o envio HTTP autenticado de JSON normalizado; não é um receptor compatível com a assinatura nativa de webhook GitHub.


## Contrato do evento e comportamento esperado

O workflow envia somente metadados: repositório, ator, tipo de evento, ação, ref, SHA e workflow. Não envia diffs, conteúdo de arquivos, comentários, nomes de secrets ou tokens. A severidade inicial permanece `low`; a regra de detecção precisa estar habilitada para gerar detecção.

A chave externa usa repositório, tipo de evento, run ID e tentativa. O endpoint SWIRI faz deduplicação por `workspace_id + source + external_event_id`. Respostas HTTP diferentes de 200/201, JSON sem `ok=true` ou `accepted=true` fazem o job falhar para facilitar diagnóstico. Reenvios usam o mesmo identificador idempotente.

## Limite de escopo

O endpoint de ingestão atual autentica com token Bearer SWIRI. A integração não configura um webhook nativo GitHub com HMAC. O cadastro de fonte não cria credencial automaticamente: a credencial precisa ser provisionada no SWIRI e guardada no GitHub Actions Secret.
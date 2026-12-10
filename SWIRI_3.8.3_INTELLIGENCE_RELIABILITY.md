# SWIRI 3.8.3 — Intelligence & Reliability

## Escopo
- Assistente Gemini com contexto limitado ao workspace autenticado.
- Separação explícita entre fatos observados, interpretação e recomendação.
- Consultas com colunas explícitas, ordenação por campo de atualização e limite de 10 registros por fonte.
- CORS por lista de origens autorizadas.
- Modelo principal e contingência configuráveis por segredo.
- Timeout de 11 segundos por tentativa; no máximo dois modelos por solicitação.
- Mensagens de erro operacionais sem expor conteúdo sensível do provedor.
- UI com layout adaptável em telas estreitas e orientação horizontal.
- Assistente permanece somente leitura.

## Segredos / configuração Supabase
Obrigatórios:
- GEMINI_API_KEY

Opcionais:
- SWIRI_GEMINI_MODEL (padrão: gemini-3.8-flash)
- SWIRI_GEMINI_FALLBACK_MODEL (padrão: gemini-3.5-flash-lite)
- SWIRI_ALLOWED_ORIGINS (padrão: https://onsitelimavirtual.github.io; lista separada por vírgulas)

Não colocar chaves Gemini no frontend ou repositório. Não enviar chave em chat.

## QA
Os testes estáticos verificam contratos de autenticação, RLS, leitura, limites, fallback, CORS e responsividade. Eles não substituem teste de integração com chave válida, teste de autorização com dois usuários/workspaces, validação manual em dispositivos móveis, ou teste real de recuperação de backup.

## Critérios de homologação
1. Pelo menos uma chamada Gemini HTTP 200 usando a chave do projeto.
2. Fallback testado sem produzir duplicidade de resposta.
3. Nenhum acesso cruzado entre workspaces em teste negativo.
4. Nenhuma chave ou dado sensível no frontend/logs.
5. QA automatizado aprovado e evidência dos testes reais anexada.
6. Verificação visual em mobile, desktop e landscape.
7. Falhas ou fontes indisponíveis permanecem identificadas como bloqueios, nunca PASS.

## Limitações
A resposta é apoio analítico, não detecção autônoma certificada. Ausência de incidentes/deteções não prova ausência de ameaça. Nenhuma correção é executada pelo assistente.

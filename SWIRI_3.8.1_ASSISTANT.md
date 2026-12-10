# SWIRI 3.8.1 — Intelligence Assistant

## Escopo
Integração conversacional inspirada na experiência do Assistente VIP do Pacific VIP OS, com Gemini no backend Supabase. Não reutiliza a chave Gemini do Pacific e não compartilha dados ou sessões entre produtos.

## Segurança e limites
- Edge Function `swiri-assistant` exige JWT (`verify_jwt=true`) e valida o usuário com Supabase Auth.
- O workspace é validado usando o JWT do usuário. Consultas usam a chave pública e mantêm RLS ativo.
- Contexto limitado a incidentes, detecções, evidências, propostas, perfis UEBA, ativos e integrações do workspace.
- O modelo recebe apenas campos selecionados; conteúdo de evidência integral não é enviado.
- Gemini API key fica somente no segredo do backend `GEMINI_API_KEY`.
- Respostas são somente leitura; nenhuma ação, playbook, bloqueio ou correção é executada.
- Modelo padrão: `gemini-2.5-flash`.

## Configuração necessária
No Supabase Dashboard do projeto `xacuawtdrdqjoyxmkykg`, em Edge Functions > Secrets, adicionar:
- `GEMINI_API_KEY` = chave de API do Google AI Studio.

Não inserir a chave no GitHub, HTML, JavaScript do navegador, chat ou repositório Pacific.

## Teste pós-configuração
1. Entrar no SWIRI com usuário autorizado.
2. Selecionar workspace e abrir Assistente IA.
3. Perguntar: “Resuma o estado atual deste workspace e diferencie fatos de pendências.”
4. Confirmar resposta e fontes consultadas.
5. Testar sem sessão (deve retornar 401).
6. Testar workspace não autorizado (deve retornar 403).
7. Confirmar que não há chave Gemini no bundle do frontend.
8. Verificar logs da Edge Function e revisar conteúdo enviado ao provedor.

## Limitações
A resposta depende dos registros retornados pelas políticas RLS e do schema disponível. Consultas de tabelas indisponíveis aparecem como fonte indisponível. O assistente não substitui analista, SIEM, SOC ou validação independente. Ausência de registro não comprova ausência de ameaça.

## Status
Código preparado. Para teste real com Gemini é necessário cadastrar o segredo `GEMINI_API_KEY` no painel Supabase; não foi incluída nenhuma chave no código.

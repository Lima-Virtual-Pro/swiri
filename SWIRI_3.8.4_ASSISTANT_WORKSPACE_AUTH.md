# SWIRI 3.8.4 — Autorização do Assistente por workspace

- Exige Bearer JWT e valida a identidade com Supabase Auth.
- O workspace recebido do navegador é apenas seletor.
- O proprietário é validado por `swiri_workspaces.owner_id`; demais usuários precisam de vínculo em `swiri_workspace_members`.
- Consultas de autorização e contexto usam o mesmo cliente Supabase com JWT, mantendo RLS.
- Falha/erro de associação nega acesso (fail closed).
- Sem `service_role`; Assistente permanece somente leitura.
- Corpo limitado a 16 KB; pergunta limitada a 4.000 caracteres.
- Edge Function implantada no Supabase como v14, `verify_jwt=true`.
- Testes estáticos não substituem validação HTTP com duas sessões reais.

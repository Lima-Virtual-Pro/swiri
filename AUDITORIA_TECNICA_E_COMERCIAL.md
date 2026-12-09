# SWIRI — Auditoria Técnica, Privacidade e Prontidão Comercial

**Revisão:** 09/12/2026  
**Copyright:** © 2026 Nailson Lima  
**Contato:** onsite.limavirtual@gmail.com  
**Repositório/branch:** onsitelimavirtual/swiri · portfoliolimavirtual  
**Backend inspecionado:** Supabase · projeto xacuawtdrdqjoyxmkykg

## 1. Escopo e método

Revisão estática do frontend index.html, documentação, agente collector/swiri_collector.py, testes adicionados, funções Edge ativas, esquema de tabelas, índices e políticas RLS do domínio swiri_*. Foram comparados os fluxos declarados com o código disponível.

**Limites:** esta revisão não é pentest, auditoria independente certificada, teste de carga, análise dinâmica completa, revisão jurídica por advogado nem homologação em máquinas Windows/Linux reais. Não foi possível executar um fluxo ponta a ponta com host real; há workspace cadastrado e integrações pendentes, mas ainda não há agente conectado.

## 2. Estado técnico observado

| Componente | Estado observado |
|---|---|
| Frontend GitHub Pages | index.html atualizado; sintaxe JavaScript verificada após retirar a linha de importação de módulo para a checagem sintática |
| swiri-api | ACTIVE · v1 · JWT obrigatório |
| swiri-analyze | ACTIVE · v2 · JWT obrigatório |
| swiri-ops | ACTIVE · v1 · JWT obrigatório |
| swiri-ingest | ACTIVE · v8 · JWT do gateway desativado; endpoint valida token de integração próprio |
| Workspace | 1 workspace e 1 membro observados na consulta de 09/12/2026 |
| Deduplicação | índice único confirmado em (workspace_id, source, external_event_id) |
| Credenciais | token aleatório; banco armazena SHA-256 e prefixo, não o token completo |
| RLS | políticas consultadas para workspaces, membros, ativos, integrações, eventos, regras, detecções, incidentes, ações, playbooks, execuções e QA |
| Wazuh | referências operacionais removidas do painel, endpoint de ingestão e arquivos específicos do conector |

## 3. Controles confirmados por inspeção

- Autenticação de usuário por Supabase Auth nas funções de API, análise e operações.
- Verificação de associação e papel do usuário ao workspace nas rotas administrativas.
- RLS com separação por workspace_id e papéis owner/admin/analyst/viewer conforme operação.
- Privilégios SQL de anon revogados em todas as tabelas swiri_*; authenticated recebeu somente SELECT/INSERT/UPDATE/DELETE necessários por tabela, sem TRUNCATE, REFERENCES ou TRIGGER. Verificação posterior confirmou anon sem SELECT e authenticated sem TRUNCATE em todas as tabelas do domínio.
- Credenciais de integração protegidas por hash e não recuperáveis em texto claro após a emissão.
- Provisionamento e revogação de credenciais restritos a owner/admin.
- Limitação de ingestão por credencial: 60 requisições por minuto.
- Tamanho máximo do corpo de ingestão: 256 KiB, agora medido em bytes UTF-8.
- Janela temporal de eventos: até 90 dias no passado e tolerância de 5 minutos no futuro.
- Deduplicação por workspace, fonte e identificador externo.
- Playbooks e propostas permanecem em modo manual_only; aprovação não dispara comandos externos.
- O frontend examinado contém chave publishable do Supabase, destinada ao cliente; não foi identificada chave service-role nesse arquivo. A auditoria não equivale a uma varredura completa de segredos de todo o histórico Git.

## 4. Correções aplicadas nesta revisão

1. Criados termos.html e privacidade.html com identificação autoral, contato, escopo, responsabilidades, categorias de dados, direitos, provedores e limitações.
2. Criada seção Termos e Privacidade dentro do painel, com leitura em iframe, além de links disponíveis na tela de autenticação.
3. Adicionado rodapé com Copyright © 2026 Nailson Lima e onsite.limavirtual@gmail.com.
4. Removidos o adaptador e o manual específicos de Wazuh do branch ativo.
5. Removido o endpoint especializado Wazuh do swiri-ingest; permanece a ingestão genérica autenticada e o caminho do SWIRI Collector.
6. Corrigido o limite do corpo para contar bytes UTF-8, não caracteres JavaScript.
7. Corrigida a retomada Linux do Collector: cursor avança após cada evento entregue com sucesso, evitando reprocessamento ilimitado do mesmo lote quando o limite 60/min é atingido.
8. Melhorada a classificação de eventos Linux para ignorar mensagens SSH de autenticação bem-sucedida e reduzir falsos positivos.
9. Adicionados testes unitários de classificação Linux e de checkpoint após falha parcial, além de workflow GitHub Actions para compilação e testes.
10. Cadastro de novas contas passou a exigir marcação explícita de aceitação dos Termos e da Política; versão e data/hora são incluídas nos metadados de autenticação. Esse registro é evidência operacional, não trilha imutável ou assinatura eletrônica qualificada.

## 5. Limitações funcionais ainda existentes

- Collector 0.2.0 é piloto: não é serviço Windows nem daemon Linux instalável.
- Não há fila local durável de eventos; a retomada usa checkpoint, mas indisponibilidade prolongada e rotação/expiração do journal podem causar perda de telemetria.
- Não há instalador assinado, atualização automática, proteção anti-tamper, heartbeat, inventário central de agentes ou rotação centralizada de tokens.
- Não há matriz validada de versões e configurações Windows/Linux.
- Os eventos Windows/Linux cobertos são uma seleção inicial, não cobertura integral de auditoria do sistema.
- As severidades e scores são regras determinísticas explicáveis, não probabilidades calibradas. O Collector 0.2.0 adicionou validação de configuração, tratamento de checkpoint corrompido e maior precisão inicial nas classificações Linux.
- Não foi testada a precisão operacional dos alertas nem medido o volume máximo suportado. Não há fila durável de eventos.

## 6. Pendências para operação comercial

| Prioridade | Pendência | Condição para encerramento |
|---|---|---|
| Crítica | Pentest independente e revisão de segurança dinâmica | Relatório, correções e reteste |
| Crítica | Teste ponta a ponta com hosts reais | Windows e Linux enviando eventos a workspace de teste; evidência no painel e validação de deduplicação/revogação |
| Crítica | Backup, restauração e continuidade | Política de backup, cópia protegida/imutável, teste de restore e RTO/RPO aprovados |
| Alta | Acordo de Tratamento de Dados (DPA) | Definir controlador/operador por operação, instruções, suboperadores, incidentes, retenção e descarte |
| Alta | Retenção e eliminação | Tabela por categoria, prazo, mecanismo de expurgo, backups e comprovante de descarte |
| Alta | Inventário contratual de provedores e transferência internacional | Confirmar regiões, suboperadores, contratos e mecanismo legal de transferência |
| Alta | Identificação jurídica do fornecedor | Confirmar nome empresarial ou pessoa contratante, CPF/CNPJ, endereço e representante para documentos comerciais |
| Alta | SLA e suporte | Definir disponibilidade, atendimento, severidades, horários, RTO/RPO e limites de suporte |
| Média | CI efetivamente executado | Workflow GitHub Actions #8 concluído com sucesso; o workflow #7 também passou (compilação e testes unitários) |
| Média | Teste de carga e rate limit | Medir eventos/minuto, latência, filas, comportamento em 429/5xx e recuperação |
| Média | Revisão de papéis e cenários RLS | Testes negativos reais para owner/admin/analyst/viewer e isolamento entre workspaces |
| Média | Processo de vulnerabilidades e atualização | Canal de reporte, triagem, prazos, changelog e política de correção |

## 7. Observações legais e de privacidade

Os documentos publicados são uma base informativa, não substituem parecer jurídico, contrato com clientes ou DPA. A função de controlador ou operador decorre da atividade real e das decisões sobre o tratamento, não apenas do rótulo contratual. O cliente que envia telemetria deve verificar sua autorização, finalidade e base legal e informar os titulares quando exigido.

A política registra expressamente que prazos concretos de retenção, localização de processamento, suboperadores, identidade jurídica completa do fornecedor e eventual encarregado formal ainda precisam ser confirmados. Esses pontos não foram inventados nem declarados como concluídos.

## 8. Conclusão de prontidão

**Resultado: pronto para avaliação controlada e piloto técnico limitado; não homologado para produção crítica nem para comercialização com promessas de SLA ou conformidade garantida.**

As correções documentais, de código e de privilégios SQL desta revisão foram aplicadas ao branch ativo e ao projeto Supabase. A entrega comercial final depende principalmente de pentest, testes reais de agente, continuidade/backup, DPA, retenção e identificação jurídica/contratual do fornecedor.

## 9. Referências normativas

- Lei nº 13.709/2018 (LGPD), texto compilado: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm
- ANPD — Direitos dos titulares: https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados/direito-dos-titulares
- ANPD — Comunicação de incidentes de segurança: https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis

---
Copyright © 2026 Nailson Lima · onsite.limavirtual@gmail.com

## 10. Verificação complementar de integrações e interface — 09/12/2026

- A captura Android revelou erro `URL is not a constructor`. Causa identificada no frontend: a constante de configuração chamada `URL` sombreava o construtor global `URL`. Corrigido para `window.URL`.
- A tentativa de cadastrar novamente a mesma fonte gerava violação da constraint única `(workspace_id, provider, display_name)`. O formulário agora consulta previamente o registro e trata a condição concorrente PostgreSQL `23505` sem erro bruto ao usuário.
- Os registros observados no banco: 3 fontes pendentes, 0 credenciais ativas e nenhuma fonte com `last_seen_at`. Portanto, nenhum conector está comprovadamente transmitindo eventos no momento da consulta.
- Os documentos `termos.html` e `privacidade.html` existem no branch e a seção interna usa iframe. O frontend passou a verificar HTTP e conteúdo antes de exibir o documento, informando indisponibilidade de forma explícita.
- Modos: Agente funciona com o SWIRI Collector 0.2.0 e endpoint de ingestão, ainda sem homologação em host real; Webhook aceita POST JSON normalizado com Bearer token; Polling não tem adaptador; Manual é apenas cadastro/fluxo administrativo.
- GitHub: adicionado exemplo de encaminhamento via GitHub Actions. O webhook nativo do GitHub não é compatível diretamente porque assina requisições com HMAC e o endpoint atual exige Bearer token. O workflow Actions usa GitHub Secrets e converte os eventos para o contrato JSON do SWIRI.
- A revisão de frontend QA foi ampliada para verificar o uso seguro de URL, prevenção de duplicidade e carregamento dos documentos legais.


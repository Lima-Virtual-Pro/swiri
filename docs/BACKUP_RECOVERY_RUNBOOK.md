# SWIRI — Runbook de Backup e Recuperação

**Status:** procedimento operacional proposto; ainda não homologado por restauração real.  
**Escopo:** dados e configuração do SWIRI no projeto Supabase compartilhado da Lima Virtual.  
**Regra de segurança:** não executar restauração, limpeza ou alteração de esquema no projeto compartilhado como teste.

## 1. Objetivo e limites

Este runbook define como preparar uma cópia recuperável, validar a cópia em ambiente isolado e registrar evidências. A existência de backups gerenciados pelo provedor, sua retenção e recuperação pontual dependem do plano e das configurações efetivamente contratadas. Não presumir que backup automático esteja habilitado.

O SWIRI utiliza um projeto Supabase compartilhado com outros aplicativos. Uma restauração integral pode afetar sistemas que não pertencem ao SWIRI. Por isso, a recuperação integral deve ocorrer somente em projeto isolado, após avaliação de impacto e autorização formal.

## 2. Inventário antes do backup

Registrar em cofre/documento operacional com acesso restrito:

- Identificador do projeto e região Supabase.
- Plano contratado e recursos de backup/PITR efetivamente disponíveis.
- Data/hora UTC da última cópia confirmada e período de retenção.
- Escopo: banco, Storage (se utilizado), Edge Functions, variáveis/segredos e configurações Auth.
- Versões/commit da aplicação e migrações aplicadas.
- Responsável pela execução, revisor e autorização.

Nunca inserir senha de banco, service_role, JWT, token de integração ou conteúdo de titulares no relatório de evidência.

## 3. Preparação de cópia lógica

1. Confirmar janela de manutenção ou baixa atividade, quando aplicável.
2. Usar credencial administrativa temporária, guardada em cofre e nunca em linha de comando compartilhada, issue ou log.
3. Gerar exportação lógica pelo método oficial suportado pela versão atual do Supabase CLI/console.
4. Armazenar o arquivo criptografado em repositório de backup privado, separado do repositório de código.
5. Registrar checksum SHA-256, tamanho, data/hora UTC, operador e escopo.
6. Verificar se a cópia contém o escopo pretendido e se não expõe segredos em relatórios ou logs.

A cópia lógica do PostgreSQL não deve ser presumida como backup de Storage, arquivos, segredos de Edge Functions, configuração OAuth/Auth ou variáveis de implantação. Esses itens exigem inventário e procedimento próprios.

## 4. Restauração controlada em staging

Pré-condições obrigatórias:

- Projeto Supabase de staging separado do projeto compartilhado.
- Nenhum usuário ou dado real de cliente; utilizar dados sintéticos.
- Credenciais e URLs de staging distintas das de produção.
- Autorização registrada e responsável de rollback definido.

Procedimento:

1. Criar/selecionar projeto de staging vazio e confirmar visualmente o identificador do projeto.
2. Restaurar a cópia conforme o método oficial compatível com o formato exportado.
3. Aplicar apenas as configurações e segredos de staging, nunca copiar credenciais de produção.
4. Implantar as Edge Functions e a versão de frontend correspondentes ao commit registrado.
5. Executar smoke tests de login de teste, leitura autorizada, ingestão sintética, auditoria e exportação.
6. Verificar políticas RLS e permissões com duas identidades sintéticas em workspaces distintos.
7. Confirmar que usuário A não lê nem altera registros de B; registrar resultado sem expor tokens.
8. Medir tempo total de recuperação e comparar com RTO/RPO aprovados.
9. Descartar o staging de teste de forma controlada após retenção da evidência.

**Proibido:** apontar scripts de teste para produção, restaurar dump sobre o banco compartilhado, apagar tabelas para simular falha ou usar contas/dados reais como massa de teste.

## 5. Critérios de aceite

| Controle | Evidência necessária | Estado |
|---|---|---|
| Backup gerenciado | Captura/exportação da configuração do provedor e retenção | Pendente |
| Cópia lógica | Arquivo criptografado, checksum e metadados | Pendente |
| Recuperação | Restauração concluída em staging isolado | Pendente |
| Integridade | Contagens/consultas de reconciliação e smoke tests | Pendente |
| Isolamento | Testes negativos entre dois workspaces | Pendente |
| RPO | Perda máxima de dados medida e aprovada | Pendente |
| RTO | Tempo de recuperação medido e aprovado | Pendente |
| Storage e funções | Evidência separada de cópia/reimplantação | Pendente |
| Aprovação | Operador e revisor identificados | Pendente |

## 6. Registro de ensaio

Preencher somente após execução real:

- ID do ensaio:
- Projeto de staging:
- Commit SWIRI:
- Identificador/checksum do backup:
- Data/hora de início (UTC):
- Data/hora de término (UTC):
- RPO observado:
- RTO observado:
- Testes executados e resultados:
- Falhas e ações corretivas:
- Operador:
- Revisor:
- Aprovação:

Não preencher os campos com estimativas ou valores presumidos.

## 7. Incidente real

Em incidente real, preservar evidências, abrir registro de incidente, avaliar impacto nos demais aplicativos do projeto compartilhado e obter autorização do responsável pelo ambiente antes de qualquer restauração. Priorizar recuperação em projeto isolado e troca controlada de tráfego somente após validação. Não executar rollback destrutivo sem plano e aprovação.

## 8. Revisão

Revisar este runbook após mudança de plano Supabase, arquitetura, escopo de dados, estratégia de backup, migração relevante ou ensaio de recuperação. O runbook documentado não significa que backup ou restauração já foram testados.

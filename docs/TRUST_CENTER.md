# SWIRI Trust Center

**Status:** documentação de transparência em evolução  
**Produto:** SWIRI — Security Web Intelligent Response Interface  
**Responsável pelo produto:** Lima Virtual  
**Contato:** onsite.limavirtual@gmail.com  
**Última revisão:** 10/12/2026

## Propósito

Este documento apresenta, de forma transparente, os controles e limites conhecidos do SWIRI. Não constitui certificação, laudo de segurança, garantia de disponibilidade ou declaração de conformidade integral.

## Arquitetura atualmente identificada

- Interface web hospedada em GitHub Pages.
- Supabase utilizado para autenticação, persistência e Edge Functions.
- Isolamento lógico por workspace, sujeito à validação contínua das políticas RLS.
- Ingestão de eventos por endpoint webhook autenticado e integrações configuradas.
- GitHub Actions pode encaminhar metadados de atividade do repositório para o endpoint de ingestão.
- Trilha de auditoria persistida com encadeamento SHA-256 conforme a implementação atual.

## Segurança e credenciais

- Tokens de integração devem ser tratados como segredos e armazenados em cofres apropriados.
- O SWIRI informa que a credencial de ingestão é exibida uma única vez e que o backend armazena hash da credencial.
- Não publique chaves administrativas, tokens, dados de sessão ou segredos em repositórios, documentação ou capturas de tela.
- Credenciais comprometidas devem ser revogadas e substituídas.
- A autenticação de usuário e a autorização por workspace devem ser testadas separadamente.

## Telemetria e integrações

O cadastro de uma fonte não comprova conectividade. Uma fonte só deve ser considerada operacional quando houver evidência de recebimento de evento, timestamp recente, autenticação válida e processamento correspondente.

O Collector SWIRI está identificado como piloto. Não deve ser anunciado como agente de produção, serviço persistente ou compatível com todos os sistemas operacionais até que a homologação específica seja concluída.

## Análise e resposta

- A análise utiliza regras e critérios determinísticos; scores não devem ser apresentados como probabilidades estatísticas calibradas.
- A aprovação de um playbook não significa que a ação foi executada.
- A execução de ações externas deve permanecer desabilitada até existir implementação, autorização, controle de escopo, registro de resultado e mecanismo seguro de reversão.
- Ações sensíveis devem exigir aprovação humana e trilha de auditoria.

## Privacidade e LGPD

A organização responsável deve documentar finalidades, categorias de dados, bases legais, retenção, descarte, operadores, subprocessadores, localização de dados, canal de direitos dos titulares e procedimento de incidentes. O presente documento não substitui contrato de tratamento de dados, aviso de privacidade completo ou avaliação jurídica.

## Validações ainda necessárias

Os itens abaixo não são declarados como concluídos até que existam evidências datadas e revisadas:

- Pentest independente e reteste das correções.
- Threat model e revisão de arquitetura.
- Testes de isolamento entre workspaces e revisão de RLS.
- Teste de backup e restauração com RPO/RTO definidos.
- Testes ponta a ponta para ingestão, análise, aprovação, execução e auditoria.
- Homologação do Collector em cada sistema operacional suportado.
- Inventário SBOM, política de atualização e resposta a vulnerabilidades.
- Política formal de retenção e descarte.
- SLA, suporte e processo de comunicação de incidentes.

## Divulgação responsável de vulnerabilidades

Relate vulnerabilidades de forma privada para **onsite.limavirtual@gmail.com**, incluindo descrição, impacto, passos de reprodução seguros e evidência não sensível. Não inclua dados pessoais, tokens ou informações de terceiros. A equipe deverá confirmar o recebimento e coordenar a análise e correção.

## Histórico de revisão

| Data | Alteração |
|---|---|
| 10/12/2026 | Primeira versão do Trust Center e registro explícito das validações pendentes. |

---
Copyright © 2026 Lima Virtual. SWIRI é um produto em evolução.

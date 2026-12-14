# Melhorias de dezembro/2026

14 branches, cada uma com uma melhoria e documentação própria em `docs/melhorias/`.
Todas partem do `main` (commit `29f28e6`) e passaram no build da Vercel (versão de teste de cada branch: READY).

## Jeito mais simples: tudo de uma vez

A branch **`melhorias-todas`** já tem as 14 juntas, com os conflitos resolvidos e alguns ajustes que só existem com tudo junto:
- a tela do serviço junta situação, Pix e WhatsApp, e a mensagem de cobrança já leva o **Pix copia e cola**;
- orçamento aprovado vira serviço **Em análise** (em andamento);
- o **backup** inclui orçamentos, estoque, contas fixas e limites;
- as **notificações** também avisam conta fixa para confirmar vencendo amanhã e limite de categoria em 80% ou estourado;
- o **modo escuro** cobre as telas novas;
- o menu do computador ficou mais curto ("Finanças", "Conta") e rola de lado em telas médias.

No GitHub: **Pull requests → New → base `main` ← compare `melhorias-todas` → Create → Merge**.

## Jeito por partes (escolher quais entram)

Cada branch funciona sozinha a partir do `main`. Se juntar mais de uma, o GitHub vai mostrar **conflitos** em arquivos que todas mexem (`app/globals.css`, `lib/db.ts`, menus, tela do serviço). Nesses casos, ou resolve mantendo os dois lados, ou usa a `melhorias-todas`.

| # | Branch | O que é | Doc |
|---|---|---|---|
| 1 | `fix/largura-celular` | Corrige Reserva e Relatório mensal mais largos que o celular (o Safari diminuía o zoom) | [largura-celular](melhorias/largura-celular.md) |
| 2 | `feat/status-servico` | Situação do serviço (recebido → entregue), quadro "Na bancada", link para o cliente acompanhar | [status-servico](melhorias/status-servico.md) |
| 3 | `feat/whatsapp-cliente` | WhatsApp do cliente e mensagens prontas (pronto, valor, cobrança, garantia) | [whatsapp-cliente](melhorias/whatsapp-cliente.md) |
| 4 | `feat/clientes` | Tela de clientes com histórico, totais, garantia e equipamentos | [clientes](melhorias/clientes.md) |
| 5 | `feat/pix-recibo` | Chave Pix, QR Code e copia e cola no serviço e no comprovante | [pix-recibo](melhorias/pix-recibo.md) |
| 6 | `feat/orcamentos` | Orçamentos com PDF, aprovar vira serviço | [orcamentos](melhorias/orcamentos.md) |
| 7 | `feat/estoque-pecas` | Estoque de peças com custo médio e baixa automática no serviço | [estoque-pecas](melhorias/estoque-pecas.md) |
| 8 | `feat/siri-lancamento` | "E aí Siri, gastei 30 no mercado" (Pix, dinheiro, débito, entradas) | [siri-lancamento](melhorias/siri-lancamento.md) |
| 9 | `feat/contas-fixas` | Contas fixas e assinaturas com lançamento automático e aviso | [contas-fixas](melhorias/contas-fixas.md) |
| 10 | `feat/limites-categoria` | Limite por categoria com barras no painel | [limites-categoria](melhorias/limites-categoria.md) |
| 11 | `feat/importar-fatura` | Importar fatura/extrato (CSV Nubank, CSV genérico, OFX) | [importar-fatura](melhorias/importar-fatura.md) |
| 12 | `feat/notificacoes-push` | Notificações no iPhone (fatura, resumo semanal, serviços a receber) | [notificacoes-push](melhorias/notificacoes-push.md) |
| 13 | `feat/modo-escuro` | Modo escuro automático/claro/escuro | [modo-escuro](melhorias/modo-escuro.md) |
| 14 | `feat/backup-excel` | Backup completo em Excel | [backup-excel](melhorias/backup-excel.md) |

## Banco de dados
- Nada precisa ser feito à mão: as mudanças rodam sozinhas na primeira vez que o app abre depois do deploy (só **adicionam** tabelas e colunas, nada é apagado ou alterado).
- Testado em banco vazio (conta nova) e no banco com dados.
- As versões de teste da Vercel usam o mesmo banco da produção. Abrir uma versão de teste já cria as tabelas novas dela, o que não atrapalha a versão publicada.

## Depois do merge (checklist rápido)
1. Abrir o app e ver se o Início e as Finanças carregam (é quando o banco se atualiza).
2. **Minha conta → Dados do recibo**: preencher a **chave Pix**.
3. **Minha conta → Notificações**: no iPhone, com o app na tela de início, tocar em "Ativar" e depois em "Mandar teste".
4. (Recomendado) Vercel → Settings → Environment Variables: criar `CRON_SECRET` com um texto aleatório. Isso protege o envio diário de avisos.
5. Para a Siri: criar o atalho "Gastei" seguindo o passo a passo em **Cartões e faturas**.

## O que não deu para testar aqui
- Entrega real de notificação no iPhone (o navegador de teste não aceita notificações). O primeiro teste real é o botão "Mandar teste".
- O atalho da Siri e a automação da Carteira rodando no iPhone. O endereço que recebe foi testado com as mesmas chamadas que o atalho faz.

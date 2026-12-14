# Notificações no celular

Branch: `feat/notificacoes-push`

## O que faz
- Em **Minha conta** aparece o quadro **Notificações** com o botão "Ativar notificações neste aparelho" (e "Mandar teste" / "Desligar").
- Uma vez por dia (8h14 de Brasília) o myControl manda, para quem ativou:
  - **Fatura fecha amanhã**: "Fatura do Nubank fecha amanhã. Até agora: R$ 697,99."
  - **Fatura vence**: 2 dias antes e no dia, com o valor da fatura fechada (some quando marcada como paga).
  - **Domingo**: resumo dos gastos dos últimos 7 dias.
  - **Segunda** (trabalho): serviços sem pagamento há mais de 15 dias, com o total.
- Tocar na notificação abre a tela certa (Cartões, Painel, Serviços a receber).
- Cada aviso sai **uma vez só**, mesmo se o agendamento rodar de novo.

## No iPhone
- Só funciona com o myControl **adicionado à tela de início** (Safari → Compartilhar → Adicionar à Tela de Início) e **iOS 16.4 ou mais novo**. Fora disso, o quadro explica o que fazer.
- Depois de ativar, chega uma notificação de teste.

## Custo
Nenhum: Web Push padrão (o próprio iPhone/Google entregam). O agendamento diário usa os Cron Jobs da Vercel, que o plano gratuito permite (1 vez por dia).

## Mudanças técnicas
- Banco (automático): tabelas `app_config` (guarda as chaves VAPID, geradas sozinhas no primeiro uso), `push_inscricoes`, `notificacoes_enviadas`.
- `vercel.json`: agendamento `17 11 * * *` (UTC) chamando `/api/cron/avisos`. **Só roda em produção**, depois do merge.
- Segurança do agendamento: se existir a variável `CRON_SECRET` na Vercel, só aceita chamadas com ela (a Vercel manda sozinha). Sem a variável, aceita só o agendador da Vercel. Recomendo criar `CRON_SECRET` (qualquer texto aleatório) em Settings → Environment Variables.
- Opcional: `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`/`VAPID_SUBJECT` se quiser fixar as chaves por variável.
- `public/sw.js` (service worker), `lib/push.ts`, `lib/avisos.ts`, `app/api/cron/avisos/route.ts`, `app/conta/push-actions.ts`, `components/AtivarNotificacoes.tsx`.
- Dependência nova: `web-push`.

## Testado
Service worker público, agendamento recusa chamada sem autorização, chaves VAPID geradas e guardadas, avisos simulados em datas diferentes (vence em 2 dias, vence hoje, fecha amanhã, serviços a receber, resumo de domingo).
Não deu para testar a entrega real aqui (o navegador de teste não aceita notificações): **primeiro teste real é no teu iPhone**, pelo botão "Mandar teste".

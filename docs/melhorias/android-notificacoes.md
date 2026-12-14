# Lançar sozinho no Android (notificações do banco)

Branch: `feat/android-notificacoes`

## O que faz
O equivalente, no Android, da automação "Transação" do iPhone. Um app de automação (o **MacroDroid**, grátis) lê a notificação de compra do banco e manda o texto para o myControl, que entende e lança o gasto:

| Notificação | Vira |
|---|---|
| "Compra de R$ 32,90 APROVADA em UBER *TRIP para o cartão com final 1234." (app Nubank) | Crédito R$ 32,90 · Uber *Trip · cartão Nubank · Transporte |
| "Compra no débito aprovada: R$ 18,50 em PADARIA CENTRAL" | Débito R$ 18,50 · Padaria Central |
| "Compra aprovada no seu cartão final 1234 de R$ 89,90 em 14/12 às 10:30, FARMACIA PANVEL." | Crédito R$ 89,90 · Farmacia Panvel |
| "Você enviou R$ 50,00 para Maria Silva" | Pix R$ 50,00 · Pix para Maria Silva |
| "Você recebeu um Pix de R$ 200,00 de João Souza" | **Entrada** R$ 200,00 |
| Fatura fechou, compra negada, estorno, código de segurança | Ignorado |

- O cartão é escolhido pelo nome do app do banco (Nubank → cartão "Nubank"); se não achar, vai para o cartão mais usado.
- Notificação repetida em 3 minutos não duplica.
- Entra com a etiqueta **auto**, como as do iPhone.

## Como configurar (também está em Cartões e faturas → "Como configurar no Android")
1. Instalar o MacroDroid e permitir acesso às notificações.
2. Nova macro → gatilho **Notificação recebida** (apps dos bancos).
3. Ação **Requisição HTTP**: POST para `https://mycontrol-app.vercel.app/api/integracao/notificacao`, cabeçalho `Authorization: Bearer <chave>`, corpo JSON com `titulo`, `texto` e `app` vindos das variáveis da notificação.

## Mudanças técnicas
- `lib/notificacao.ts` (interpreta o texto), `app/api/integracao/notificacao/route.ts`, `cartaoMaisUsado` em `lib/integracao.ts`.
- Título do quadro passou a "Lançar sozinho pelo celular" e ganhou a seção do Android.
- Sem mudança no banco.

## Testado
10 textos de notificação no interpretador; endpoint com compra, repetição, Pix recebido, aviso de fatura, variável não substituída e teste de conexão.
Os textos reais variam entre bancos e versões dos apps: se algum banco vier com um formato diferente, é só me mandar o texto da notificação que eu ajusto.

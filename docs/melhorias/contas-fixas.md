# Contas fixas e assinaturas

Branch: `feat/contas-fixas`

## O que faz
- Nova aba **Contas fixas** nas finanças pessoais (Painel · Gastos · Entradas · **Contas fixas** · ...).
- Cadastra cada conta com valor, dia do vencimento, categoria e como paga (Pix, débito, boleto, dinheiro ou crédito num cartão).
- Dois jeitos:
  - **Lança sozinha** (aluguel, internet, Netflix, academia): no dia do vencimento o gasto entra sozinho.
  - **Confirmo o valor** (luz, água, que mudam todo mês): aparece no Painel com o valor do mês passado para tu ajustar e tocar em **"Paguei"**.
- No **Painel** aparece o quadro **"Contas fixas"** com o que vence nos próximos 7 dias ("vence amanhã", "vence em 3 dias") e o que já venceu sem ser lançado.
- Se o app ficar fechado por um tempo, as contas automáticas dos últimos 2 meses são lançadas quando tu abrir (sem duplicar).
- Uma conta nova começa a valer a partir do próximo vencimento (não lança meses passados).
- Conta paga antes do vencimento entra com a data do dia em que tu marcou "Paguei".
- "Cancelei esta conta" para de lançar, sem apagar o histórico.

## Mudanças técnicas
- Banco (automático): tabela nova `contas_fixas`; colunas `gastos.conta_fixa_id` e `gastos.conta_fixa_mes` com índice único (uma vez por conta por mês, à prova de duplicar).
- `lib/contas-fixas.ts` (vencimento com ajuste de fim de mês, geração das vencidas, situação do mês), `app/gastos/fixas/*`, `components/gastos/ContaFixaForm.tsx`, `components/gastos/ContasDoMes.tsx`.
- A geração roda ao abrir Painel, Gastos e Contas fixas (não precisa de agendamento).
- Aba nova em `components/gastos/SubNav.tsx`.

## Testado
4 contas (2 automáticas próximas, 1 variável, 1 com vencimento passado desde outubro: gerou out/nov/dez uma vez só), "Paguei" com valor ajustado.

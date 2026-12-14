# Importar fatura ou extrato do banco

Branch: `feat/importar-fatura`

## O que faz
- Nova aba **Importar** nas finanças pessoais.
- Tu escolhe o arquivo exportado pelo banco e o myControl mostra uma prévia com todos os gastos, categoria sugerida e um aviso em cada linha. Depois é só tocar em **Importar**.
- Formatos aceitos:
  - **CSV da fatura do Nubank** (`date,title,amount`);
  - **CSV do extrato da conta Nubank** (`Data,Valor,Identificador,Descrição`), com limpeza do texto ("Transferência enviada pelo Pix - Padaria" vira "Padaria", forma Pix);
  - **CSV de outros bancos** com cabeçalho de data, descrição/histórico e valor (separador `,` ou `;`, valor com vírgula ou ponto);
  - **OFX**.
- Cuidados automáticos:
  - **Já lançado**: o que bate em valor (até 3 dias de diferença) com um gasto existente, por exemplo uma compra que entrou pelo iPhone, vem **desmarcado**.
  - **Parcela 2/3, 3/3...** de compra antiga vem desmarcada (a compra original já gerou as parcelas).
  - **Parcela 1/4** vira uma compra parcelada em 4x com o valor total.
  - Pagamentos, créditos e estornos são ignorados.
  - Categoria: a que tu já usou para o mesmo nome; senão, por palavras-chave.
- "Lançar como": crédito num cartão (vem escolhido o cartão com o nome do banco quando é fatura), "Pix/débito conforme o extrato", ou tudo Pix/débito/dinheiro.

## Mudanças técnicas
- Sem mudança no banco.
- `lib/importar.ts` (leitura de CSV/OFX, parcelas, limpeza das descrições; tenta UTF-8 e cai para Latin-1).
- `app/gastos/importar/*`, `components/gastos/ImportarFatura.tsx`; aba nova em `SubNav.tsx`.
- `lib/integracao.ts` passa a exportar `categoriaPorPalavras`.

## Testado
CSV de fatura com compra normal, parcela antiga, parcela 1/4, pagamento, duplicata de compra do iPhone; CSV do extrato do Nubank; CSV com `;`; OFX. Importação gravou crédito no cartão, com 4 parcelas na compra parcelada.

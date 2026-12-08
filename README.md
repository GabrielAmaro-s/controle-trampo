# Controle de Trampo

Controle simples de serviços de informática: cadastro de serviços, cálculo automático do acréscimo sobre peças e relatórios de faturamento e lucro.

## O que faz

- Cadastro de serviço: data, cliente, descrição, peça, custo, % de acréscimo (calcula o valor da peça sozinho), mão de obra, outros gastos e se já foi pago.
- Início com o resumo do mês, comparação com o mesmo período do mês anterior e lista do que falta receber.
- Relatórios por semana, mês, 90 dias, ano ou intervalo livre: gráfico, de onde vem o dinheiro, serviços e clientes que mais dão lucro, dicas automáticas.
- Exportação para planilha (CSV que abre no Excel) e impressão/PDF.
- Login com usuário e senha definidos nas variáveis de ambiente.

### Suprimentos (despesas da empresa)

- Compras para a empresa com categoria, fornecedor, quantidade × valor unitário (total calculado) e forma de pagamento.
- Usa os mesmos cartões: compra da empresa no crédito também soma na fatura, marcada como "Empresa".
- Os suprimentos descontam do lucro dos serviços: Início e Relatórios mostram o **lucro real**.
- Painel do mês com comparação ao mês anterior e lista de compras com filtro por fornecedor.

### Gastos pessoais

Tudo aqui é pessoal: o lucro da empresa não entra nas contas desta aba.

- **Entradas**: salário, extras, freelas, retiradas do trampo. O painel mostra o saldo do mês (entradas − gastos).
- **Reserva de emergência**: aportes e resgates com estimativa do rendimento a X% do CDI (padrão 120%), capitalizado por dia útil (base 252, feriados nacionais descontados), IR regressivo e IOF por aporte, resgates saindo dos aportes mais antigos. A taxa do CDI tem histórico: quando o Copom mudar, adiciona a nova taxa com a data. Tem simulador de aportes mensais.

- Lançamento com categoria, forma de pagamento (Pix, débito, crédito, dinheiro, boleto) e parcelas no crédito.
- Cartões com dia de fechamento, vencimento e limite. Cada compra no crédito cai na fatura certa: compra no dia do fechamento ou depois vai para a fatura seguinte; parcelas viram uma por fatura.
- Painel interativo: gasto acumulado dia a dia contra o mês anterior, categorias (clique para filtrar), formas de pagamento, últimos 6 meses e saldo "lucro do trampo − gastos".
- Faturas por cartão com status (aberta, fechada, vencida, paga, futura) e botão para marcar como paga.
- Relatório mensal imprimível com comparação contra o mês anterior.

## Variáveis de ambiente

| Nome | Para que serve |
| --- | --- |
| `DATABASE_URL` | Connection string do Postgres (Neon) |
| `APP_USER` | Usuário do login |
| `APP_PASSWORD` | Senha do login. Trocar derruba todas as sessões abertas |

As tabelas são criadas automaticamente no primeiro acesso.

## Rodar localmente

```bash
npm install
cp .env.example .env.local   # e preencha
npm run dev
```

Stack: Next.js 15 (App Router, server actions), `pg`, Postgres no Neon, deploy na Vercel.

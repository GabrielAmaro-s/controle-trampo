# myControl

Controle financeiro pessoal e profissional (serviços de informática, suprimentos, gastos pessoais, reserva): cadastro de serviços, cálculo automático do acréscimo sobre peças e relatórios de faturamento e lucro.

## O que faz

- Cadastro de serviço: data, cliente, descrição, peça, custo, % de acréscimo (calcula o valor da peça sozinho), mão de obra, outros gastos e se já foi pago.
- Início com o resumo do mês, comparação com o mesmo período do mês anterior e lista do que falta receber.
- Relatórios por semana, mês, 90 dias, ano ou intervalo livre: gráfico, de onde vem o dinheiro, serviços e clientes que mais dão lucro, dicas automáticas.
- **Recibo em PDF** por serviço: dados do emissor (Minha conta → Dados do recibo), cliente, equipamento, mão de obra e peça (sem mostrar custo nem margem), total por extenso, numeração sequencial por conta, garantia configurável (padrão 30 dias, com data de vencimento) e assinatura. Serviço não pago sai como "Comprovante".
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

## Contas

- Cada pessoa cria conta com e-mail e senha e escolhe o que usa: **Pessoal**, **Profissional** ou **os dois** (dá para trocar em Minha conta).
- Senhas guardadas com scrypt. A sessão é um **JWT HS256** (biblioteca `jose`) em cookie httpOnly, válido por 30 dias, conferido no middleware e de novo no servidor (a conta precisa existir e a versão do token precisa bater; trocar a senha ou "sair de todos os aparelhos" invalida tokens antigos).
- Todos os dados têm `usuario_id` e toda consulta filtra por ele: uma conta nunca enxerga a outra.
- O cadastro começa **fechado**. O administrador abre e fecha em Minha conta. Se o banco não tiver nenhuma conta, o primeiro cadastro vira administrador.

## Variáveis de ambiente

| Nome | Para que serve |
| --- | --- |
| `DATABASE_URL` | Connection string do Postgres (Neon) |
| `JWT_SECRET` | Segredo para assinar os tokens (mínimo 32 caracteres: `openssl rand -base64 48`). Trocar desconecta todo mundo |
| `APP_USER` / `APP_PASSWORD` / `APP_OWNER_EMAIL` | Só na primeira execução: criam a conta do dono e passam para ela os dados de antes das contas |

As tabelas são criadas e migradas automaticamente no primeiro acesso.

## Rodar localmente

```bash
npm install
cp .env.example .env.local   # e preencha
npm run dev
```

Stack: Next.js 15 (App Router, server actions), `pg`, Postgres no Neon, deploy na Vercel.

# Controle de Trampo

Controle simples de serviços de informática: cadastro de serviços, cálculo automático do acréscimo sobre peças e relatórios de faturamento e lucro.

## O que faz

- Cadastro de serviço: data, cliente, descrição, peça, custo, % de acréscimo (calcula o valor da peça sozinho), mão de obra, outros gastos e se já foi pago.
- Início com o resumo do mês, comparação com o mesmo período do mês anterior e lista do que falta receber.
- Relatórios por semana, mês, 90 dias, ano ou intervalo livre: gráfico, de onde vem o dinheiro, serviços e clientes que mais dão lucro, dicas automáticas.
- Exportação para planilha (CSV que abre no Excel) e impressão/PDF.
- Login com usuário e senha definidos nas variáveis de ambiente.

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

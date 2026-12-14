# Limite de gasto por categoria

Branch: `feat/limites-categoria`

## O que faz
- Nova aba **Limites** nas finanças pessoais.
- Para cada categoria (Alimentação, Mercado, Transporte...) tu define quanto quer gastar por mês. Do lado aparece a **média dos últimos 3 meses** para ajudar a escolher um valor realista. Deixar vazio = sem limite.
- No **Painel** aparece o quadro **"Limites do mês"**:
  - barra por categoria (verde até 80%, amarela de 80% a 100%, vermelha passou);
  - quanto sobra ou quanto passou;
  - aviso no topo ("1 categoria passou do limite", "2 já estão acima de 80%");
  - no mês corrente, a partir do dia 5, **"no ritmo atual fecha em R$ X"** quando a projeção passa do limite.
- Conta o que cai no mês (inclui parcelas do cartão que caem naquele mês, igual ao resto do painel).

## Mudanças técnicas
- Banco (automático): tabela nova `limites_categoria`.
- `lib/limites.ts` (uso, projeção e médias), `app/gastos/limites/*`, `components/gastos/LimitesForm.tsx`, `components/gastos/LimitesMes.tsx`.
- Aba nova em `components/gastos/SubNav.tsx`; quadro no topo de `app/gastos/page.tsx`.

## Testado
3 limites salvos, painel com categoria estourada, perto do limite com previsão, e dentro do limite.

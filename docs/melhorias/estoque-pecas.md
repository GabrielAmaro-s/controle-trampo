# Estoque de peças

Branch: `feat/estoque-pecas`

## O que faz
- Nova tela **Estoque** (menu do computador e "Mais" no celular).
- Cadastra as peças que tu guarda (SSD, memória, fonte...) com quantidade, custo e "avisar com" (estoque mínimo).
- **Entrada** (comprou mais): soma a quantidade e recalcula o **custo médio** (ex.: 3 a R$ 180 + 2 a R$ 210 = custo médio R$ 192).
- **Corrigir contagem**: ajusta a quantidade quando tu contar as peças.
- Mostra quanto dinheiro está parado em estoque e avisa quais peças estão acabando.
- **No novo serviço**, o quadro "Peça" ganha a opção **"Do estoque"**: escolhendo a peça, o nome e o custo (custo médio) são preenchidos e, ao salvar, **sai 1 unidade do estoque**.
- Se o serviço for excluído, a peça **volta** para o estoque.
- Histórico das últimas 30 movimentações (entrada, usada em qual serviço, ajuste).

## Limitações (de propósito, para ficar simples)
- A baixa é de 1 unidade, só ao **criar** o serviço. Editar o serviço depois não mexe no estoque.
- Compras lançadas em **Suprimentos** não entram sozinhas no estoque: a entrada é feita na tela de Estoque.

## Mudanças técnicas
- Banco (automático): tabelas novas `estoque_itens` e `estoque_movimentos`.
- `lib/estoque.ts` (custo médio, baixa e devolução), `app/estoque/*`, `components/EstoqueForms.tsx`.
- `salvarServico` dá baixa quando vem `estoque_item`; `excluirServico` devolve antes de apagar.
- Menu: `Shell.tsx`, `BarraMobile.tsx`; rota protegida em `lib/jwt.ts`.

## Testado
Cadastro com estoque inicial, entrada com custo diferente (custo médio certo), serviço usando peça do estoque (5 → 4), exclusão do serviço (4 → 5).

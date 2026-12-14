# Modo escuro

Branch: `feat/modo-escuro`

## O que faz
- Em **Minha conta → Aparência**: **Automático** (segue o celular/computador), **Claro** ou **Escuro**.
- No Automático, se o iPhone trocar de modo (por exemplo, à noite), o myControl troca junto.
- A escolha fica salva no aparelho (cookie de 1 ano) e é aplicada **antes** de a página aparecer, sem piscar branco.
- Todas as telas: fundo azul-escuro, cartões em tom um pouco mais claro, verde-água mais vivo para contraste, etiquetas (pago, a receber, parcela, auto) em versões escuras, campos de formulário e teclado/data do sistema em modo escuro.

## Mudanças técnicas
- `app/layout.tsx`: script curto no `<head>` que lê o cookie `tema` e põe a classe `escuro` no `<html>`.
- `app/globals.css`: bloco "MODO ESCURO" (variáveis de cor + ajustes de cores que estavam fixas).
- `components/EscolhaTema.tsx` em Minha conta.
- Sem mudança no banco.

## Observação
As telas novas das outras branches usam as mesmas variáveis de cor, então já ficam escuras; os ajustes finos das etiquetas delas estão na branch combinada (`melhorias-todas`).

## Testado
Início, novo serviço, painel de gastos, cartões, lançamentos, relatórios e Minha conta no celular (390 px) em modo escuro.

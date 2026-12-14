# Correção: telas mais largas que o celular

Branch: `fix/largura-celular`

## O problema
Duas telas eram mais largas que a tela do iPhone, e aí o Safari **diminuía o zoom da página inteira** (tudo ficava pequeno e a barra de baixo saía do lugar):
- **Reserva**: o formulário "Rende quantos % do CDI" esticava a coluna (576 px numa tela de 390).
- **Relatório mensal**: as tabelas de comparação (categoria, forma de pagamento, faturas, lançamentos) tinham 4 a 5 colunas de valores (494 px).

## A correção
- As grades de duas colunas não deixam mais o conteúdo esticar a coluna (`minmax(0, 1fr)`), e os cartões podem encolher.
- As tabelas do relatório ficam dentro de um quadro que **rola para o lado** quando não cabem, com letra um pouco menor no celular. A página continua do tamanho da tela.

## Testado
Medição automática de largura em 15 telas no celular de 390 px: todas com 390 px depois da correção (antes: Reserva 576, Relatório 494).

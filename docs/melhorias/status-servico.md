# Situação do serviço e link de acompanhamento

Branch: `feat/status-servico`

## O que faz
- Cada serviço tem uma **situação**: Recebido → Em análise → Aguardando peça → Pronto para retirar → Entregue.
- Na tela do serviço aparece uma linha com as 5 etapas: **um toque muda a etapa**.
- No **Início** aparece o quadro **"Na bancada"** com quantos serviços estão em cada etapa (só aparece se tiver algum não entregue). Tocar num número abre a lista filtrada.
- Na lista de **Serviços** tem o filtro "Situação" (incluindo "Na bancada (não entregues)") e uma etiqueta colorida em cada serviço que ainda não foi entregue.
- **Link para o cliente**: na tela do serviço, "Criar link para o cliente" gera um endereço público (ex.: `/acompanhar/Ab3xY...`). O botão **Enviar** abre o compartilhar do iPhone (WhatsApp, Mensagens...).
  A página mostra o nome do recibo (Minha conta → Dados do recibo), o equipamento, a linha do tempo, o total quando estiver pronto, a garantia depois de entregue e um botão "Falar no WhatsApp" (usa o telefone dos dados do recibo).
  O link pode ser desativado a qualquer momento.

## Como usar
1. Ao receber um equipamento, cadastra o serviço com Situação = **Recebido**.
2. Vai tocando nas etapas conforme avança.
3. Se quiser, cria o link e manda pro cliente.

Serviços que já existiam ficam como **Entregue**. Novos serviços também começam como Entregue (para não mudar o jeito de lançar serviços já feitos); é só trocar a Situação no formulário quando for um serviço em andamento.

## Mudanças técnicas
- Banco (automático, só adiciona): `servicos.status` (padrão `entregue`), `servicos.status_em`, `servicos.acompanhamento` + índice único.
- `lib/status.ts`: lista das etapas.
- `components/PainelStatus.tsx`, `app/acompanhar/[token]/page.tsx` (página pública, sem login; incluída em `PUBLICAS` no `middleware.ts`).
- Ações novas em `app/actions.ts`: `mudarStatus`, `gerarAcompanhamento`, `desligarAcompanhamento`; `salvarServico` grava a situação.
- O token do link tem 12 caracteres aleatórios (72 bits); a página não mostra telefone nem dados de outros serviços.

## Testado
Cadastro com situação, mudança rápida de etapa, quadro no Início, filtro na lista, página pública no celular (390 px).

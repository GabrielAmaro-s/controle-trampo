# Cobrança por Pix (QR Code e copia e cola)

Branch: `feat/pix-recibo`

## O que faz
- Campo novo em **Minha conta → Dados do recibo**: **Chave Pix** (CPF, CNPJ, e-mail, celular ou chave aleatória).
- Em todo serviço **A receber**, a tela do serviço mostra o quadro **"Cobrar por Pix"**: QR Code com o valor já preenchido e o botão **"Copiar Pix copia e cola"** (para colar no WhatsApp do cliente).
- O **comprovante em PDF** (serviço a receber) ganha o bloco "Pague com Pix" com o QR Code e o código.
- Serviço já pago não mostra Pix (o recibo continua igual).
- Sem chave cadastrada, aparece só uma dica apontando para Minha conta.

## Custo
Nenhum. É o Pix "estático" do padrão do Banco Central: o código leva a tua chave, teu nome, a cidade e o valor. O dinheiro cai direto na tua conta; o myControl não fica sabendo do pagamento (continua marcando "Pago" à mão).

## Detalhes
- Celular sem +55 vira `+55DDDNÚMERO`; CPF é conferido pelos dígitos; e-mail fica em minúsculas.
- Nome (até 25 letras) e cidade (até 15) vão sem acento, como o padrão exige. A cidade vem do campo "Cidade" dos dados do recibo.
- Cada cobrança leva a referência `SERV<número do serviço>`, que aparece no extrato do app do banco.

## Mudanças técnicas
- Sem mudança de tabela (a chave fica na tabela `config`, como os outros dados do recibo).
- `lib/pix.ts`: monta o BR Code (EMV + CRC16). Conferido com o exemplo do manual do Banco Central (CRC `1D3D`) e lendo o QR gerado.
- Dependência nova: `qrcode`.
- `components/CobrarPix.tsx`, bloco Pix em `components/ReciboPdf.tsx` e em `app/api/recibo/[id]/route.ts`.

## Testado
Chave salva, QR na tela do serviço (lido de volta com um leitor de QR, código igual ao esperado), PDF com o bloco Pix.

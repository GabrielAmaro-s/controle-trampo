# Lançar gasto falando com a Siri

Branch: `feat/siri-lancamento`

## O que faz
Completa a automação do cartão: o que não passa pelo Apple Pay (Pix, dinheiro, débito no cartão físico, entradas) é lançado por voz.
Tu fala **"E aí Siri, gastei"**, a Siri pede o texto e tu dita, por exemplo:

| Frase | Vira |
|---|---|
| "30 no mercado" | Gasto R$ 30,00 · Mercado · **Pix** (padrão quando não diz a forma) |
| "35,90 de gasolina no débito" | Gasto R$ 35,90 · Gasolina · Débito |
| "almoço 25 em dinheiro" | Gasto R$ 25,00 · Almoço · Dinheiro |
| "Uber 18,50 no Nubank" | Crédito na fatura do **Nubank** (nome do cartão citado) |
| "fone 120 reais em 3x no crédito" | Crédito em **3 parcelas** no cartão mais usado nos últimos 90 dias |
| "12 reais e 50 na padaria" | R$ 12,50 |
| "recebi 500 de salário" / "caiu 300 do freela" | **Entrada** (categoria Salário / Freela) |

A categoria segue a mesma regra das compras automáticas: o que tu já usou para aquele nome, senão palavras-chave (Uber → Transporte etc.).
O gasto entra com a etiqueta **auto** e a frase original fica na observação. A notificação responde, por exemplo: "Lançado R$ 30,00 em Mercado no Pix (Mercado)."

## Como configurar (também está na tela Cartões e faturas → "Lançar falando com a Siri")
1. Atalhos → aba Atalhos → **+** → renomear para **Gastei**.
2. Ação **Ditar Texto**.
3. Ação **Obter Conteúdo do URL**: endereço `https://mycontrol-app.vercel.app/api/integracao/lancar`, Método POST, cabeçalho `Authorization: Bearer <tua chave>` (a mesma do cartão), corpo JSON com o campo `texto` = variável **Texto Ditado**.
4. Ação **Mostrar Notificação** com **Conteúdo do URL**.
Rodando pelo ▶ sem falar nada, responde "Conexão OK!".

## Também nesta branch
- Correção: a caixa da "chave nova" estourava para a direita no celular (bug que já estava na versão publicada).

## Mudanças técnicas
- Sem mudança no banco.
- `lib/fala.ts`: interpreta a frase (valor com vírgula, milhar, "reais e 50", forma de pagamento, nome de cartão, parcelas, entrada vs gasto).
- `app/api/integracao/lancar/route.ts`: mesma chave da integração do cartão, resposta em texto para a notificação.
- Instruções novas em `components/gastos/IntegracaoIphone.tsx`.

## Testado
10 frases de exemplo no interpretador, endpoint com gasto, crédito com cartão citado, crédito sem cartão, entrada, frase sem valor, variável digitada como texto e teste de conexão.

# Avisar o cliente pelo WhatsApp

Branch: `feat/whatsapp-cliente`

## O que faz
- Campo novo no serviço: **WhatsApp do cliente** (opcional). Ao digitar o nome de um cliente que já tem telefone salvo, o número é preenchido sozinho.
- Na tela do serviço aparece o quadro **"Avisar o cliente"** com 4 mensagens prontas:
  - Pronto para retirar (com equipamento e total)
  - Passar o valor (pede autorização para seguir)
  - Lembrar do pagamento (aparece selecionada quando o serviço está "A receber")
  - Agradecer e lembrar da garantia
- O texto pode ser editado antes de mandar. **"Abrir no WhatsApp"** abre a conversa com o cliente já com a mensagem escrita; é só tocar em enviar.
- Na lista de serviços aparece o atalho "WhatsApp" ao lado de "Recibo" quando o serviço tem telefone.
- A assinatura das mensagens usa o "Título do recibo" (ou o nome) de Minha conta → Dados do recibo.

## Custo
Nenhum: usa o link oficial `wa.me`, que só abre o WhatsApp com o texto. Não precisa de API nem conta business.

## Mudanças técnicas
- Banco (automático, só adiciona): `servicos.telefone`.
- `lib/whatsapp.ts` (normaliza o número para o formato 55 + DDD + número e monta as mensagens), `components/AvisoWhatsapp.tsx`.
- `lib/sugestoes.ts` devolve o último telefone de cada cliente para o preenchimento automático.

## Testado
Cadastro com telefone, preenchimento automático pelo nome, link gerado `https://wa.me/5553...?text=...` com a mensagem certa.

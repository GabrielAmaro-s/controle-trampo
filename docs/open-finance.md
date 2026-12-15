# Open Finance (Meu Pluggy) — beta

Ligação oficial com os cartões de crédito pelo Open Finance, usando o **Meu Pluggy** (gratuito, uso pessoal).

## Como funciona

- O banco envia os dados para o Meu Pluggy **uma vez por dia** (não é instantâneo; para "na hora" continuam as notificações do iPhone/Android).
- Todo dia, na rotina das 8h17 (`/api/cron/avisos`), e quando você toca em **Conferir agora**, o myControl:
  - atualiza o **limite, disponível e vencimento oficiais** de cada cartão;
  - lê as compras dos últimos 40 dias e **lança as que faltam** (etiqueta `auto`, observação "Open Finance");
  - se já existe uma compra igual (mesmo valor, até 3 dias de diferença) lançada à mão ou pela notificação, **só liga as duas**, sem duplicar;
  - compras parceladas viram **uma compra só** com o número de parcelas (as parcelas chegam uma por fatura);
  - pagamento de fatura e créditos são ignorados;
  - **estornos** (ex.: "Estorno de Uber - NuPay", mesmo valor, até 7 dias) anulam a compra; se ela já tinha sido lançada sozinha, sai;
  - **parcelas** vêm uma por fatura com "3/12" no nome: viram uma compra só, com a data da compra estimada (parcela n cai n-1 meses depois);
  - compra em **dólar** só entra quando o banco informa o valor em reais;
  - corridas da 99 ("Pop 14dez 12h13min") viram "99 Pop";
  - a categoria vem do que você já usou para a loja; se for nova, da categoria que o banco manda.
- Cada cartão do banco precisa estar ligado a um cartão do myControl ("Lançar no cartão"). O nome é reconhecido sozinho quando bate (ex.: Nubank).

## Limites do Meu Pluggy

- Só para **uso pessoal**: a seção aparece apenas para a conta administradora e só com as credenciais configuradas.
- Até **5 conexões** (bancos). A autorização vale 1 ano e precisa ser renovada no Meu Pluggy.
- Para oferecer a outros usuários seria preciso um plano comercial da Pluggy.

## Configuração

1. Crie a conta em **meu.pluggy.ai** e conecte seus bancos.
2. Em **dashboard.pluggy.ai** (mesma conta): Customization → Connectors → ative **MeuPluggy**; crie uma aplicação e copie **Client ID** e **Client Secret** (o secret aparece uma vez).
3. Na Vercel, variáveis de ambiente do projeto: `PLUGGY_CLIENT_ID` e `PLUGGY_CLIENT_SECRET`. Faça um novo deploy.
4. No painel da Pluggy: aplicação → **Demo** → **Connect Account** → **MeuPluggy**. Em *Connected Items*, copie o **id** de cada banco.
5. No myControl: **Finanças → Cartões e faturas → Open Finance**, cole o id e toque em **Conectar**.

## Técnico

- `lib/openfinance.ts`: autenticação (`POST /auth`, chave de 2 h em cache), `GET /items/:id`, `GET /accounts?itemId&type=CREDIT`, `GET /v2/transactions` (cursor `next`).
- Tabelas `pluggy_itens` e `pluggy_contas`; coluna `gastos.pluggy_id` (única por usuário) evita lançar duas vezes.
- `PLUGGY_URL` permite apontar para um servidor de testes.

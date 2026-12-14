# App Android (Flutter)

O app fica em `mobile/` e usa a mesma conta e os mesmos dados do site, pela API `/api/v1`.

## O que tem na versão 0.1

- Entrar e criar conta (pessoal, trabalho ou os dois)
- **Painel do mês:** quanto gastou, quanto entrou, quanto sobrou, reserva, faturas dos cartões, gastos por categoria e últimos lançamentos
- **Lançamentos:** gastos e entradas do mês; arrastar para a esquerda exclui
- **Novo gasto:** Pix, débito, crédito parcelado (escolhendo o cartão), dinheiro, boleto; categoria e data
- **Nova entrada**
- **Serviços:** resumo do mês, busca, filtro pago/a receber, marcar como pago com um toque, mudar a etapa, cadastrar serviço
- **Ajustes:** cartões, sair e a **captura automática**

Reserva, limites, contas fixas, orçamentos, recibos e relatórios continuam no site.

## Captura automática das compras (sem MacroDroid)

O app tem um serviço nativo (`BancoListener.kt`) que lê as notificações do celular. Ele só olha
os apps de banco da lista (`Captura.kt`: Nubank, Inter, Itaú, Bradesco, Santander, BB, Caixa,
C6, PicPay, Mercado Pago, PagBank e outros) e só as que têm "R$". O texto vai para
`POST /api/v1/notificacao`, que usa a mesma leitura do MacroDroid (`lib/notificacao-lancar.ts`):

- compra no cartão e Pix enviado viram gasto (`automatico`), Pix recebido vira entrada
- fatura, estorno, compra negada, códigos e senhas são ignorados
- a mesma notificação repetida em 3 minutos não é lançada duas vezes
- sem internet, o aviso fica numa fila e é enviado na próxima vez

Para ligar: **Ajustes → Ler notificações dos bancos** e permitir o acesso nas configurações do Android.

## Como o APK é gerado

O ambiente de desenvolvimento não tem acesso ao Flutter, então quem compila é o GitHub Actions
(`.github/workflows/app-android.yml`), a cada push em `mobile/`:

1. `flutter create` completa o projeto Android (o git só guarda `lib/`, `test/`, o manifesto, o Kotlin e os ícones)
2. `flutter analyze` e `flutter test`
3. `flutter build apk --release` e o APK fica em **Actions → App Android → (run) → Artifacts → myControl-android**

### Assinatura

Sem configuração, cada APK sai com uma assinatura diferente e o Android não aceita instalar uma
versão por cima da outra (é preciso desinstalar antes). Para manter a mesma assinatura, crie o
segredo `ANDROID_KEYSTORE_B64` no repositório (Settings → Secrets and variables → Actions) com
um keystore em base64 (alias `androiddebugkey`, senhas `android`). Para publicar na Play Store,
o certo é uma chave de produção própria.

## API `/api/v1`

Autenticação: `Authorization: Bearer <token>` (o mesmo JWT do site, 30 dias; `GET /eu` devolve um token renovado).

| Rota | O que faz |
|---|---|
| `POST /login`, `POST /cadastro` | devolvem `{ token, usuario }` |
| `GET /eu` | usuário, categorias, formas, etapas, cartões e token renovado |
| `GET /painel?mes=` | resumo do mês |
| `GET/POST /gastos`, `DELETE /gastos/:id` | lançamentos pessoais |
| `GET/POST /entradas`, `DELETE /entradas/:id` | entradas |
| `GET/POST /cartoes` | cartões com a fatura aberta |
| `GET/POST /servicos`, `PATCH/DELETE /servicos/:id` | serviços (pago, etapa) |
| `POST /notificacao` | notificação de banco lida pelo app |

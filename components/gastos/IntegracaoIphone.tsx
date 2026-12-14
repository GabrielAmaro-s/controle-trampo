"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { gerarChaveIntegracao, desligarIntegracao } from "@/app/gastos/actions";

type Recente = { id: number; data: string; descricao: string; valor: number; categoria: string; cartao: string | null; forma: string };
type Props = { ativa: boolean; criado: string | null; usado: string | null; recentes: Recente[]; url: string; cartoes: string[] };

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const NOME_FORMA: Record<string, string> = { pix: "Pix", debito: "débito", credito: "crédito", dinheiro: "dinheiro", boleto: "boleto" };

function Copiar({ valor, rotulo }: { valor: string; rotulo: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="copiar">
      <span className="muted">{rotulo}</span>
      <div className="copiar-linha">
        <code>{valor}</code>
        <button
          type="button"
          className="btn pequeno"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(valor);
              setOk(true);
              setTimeout(() => setOk(false), 1800);
            } catch {
              /* sem permissão: o texto continua selecionável */
            }
          }}
        >
          {ok ? "Copiado" : "Copiar"}
        </button>
      </div>
    </div>
  );
}

export default function IntegracaoIphone({ ativa, criado, usado, recentes, url, cartoes }: Props) {
  const [estado, gerar, gerando] = useActionState(gerarChaveIntegracao, {});
  const chave = estado.chave;

  return (
    <section className="card integracao" id="iphone">
      <div className="card-topo">
        <h2>Lançar sozinho pelo celular</h2>
        <span className={`tag ${ativa ? "ok" : "pend"}`}>{ativa ? "Ligado" : "Desligado"}</span>
      </div>
      <p className="muted mb">
        Toda vez que você pagar por aproximação com o iPhone (Apple Pay), o app Atalhos manda a compra para cá: valor, lugar e cartão. Entra como gasto marcado
        com <span className="tag-auto">auto</span>, e você ajusta a categoria ou as parcelas se precisar.
      </p>

      {chave ? (
        <div className="chave-nova">
          <p><b>Sua chave nova.</b> Ela aparece só agora: copie e cole no atalho (passo 5). Se perder, é só gerar outra.</p>
          <Copiar rotulo="Chave" valor={chave} />
          <Copiar rotulo="Endereço" valor={url} />
        </div>
      ) : (
        <div className="acoes">
          <form action={gerar}>
            <button className="btn primario" disabled={gerando}>{gerando ? "Gerando..." : ativa ? "Gerar chave nova" : "Gerar minha chave"}</button>
          </form>
          {ativa && (
            <form action={desligarIntegracao}>
              <button className="btn perigo-leve">Desligar</button>
            </form>
          )}
        </div>
      )}
      {ativa && !chave && (
        <p className="muted pequeno-txt">
          Chave criada em {criado}
          {usado ? ` · última compra recebida em ${usado}` : " · nenhuma compra recebida ainda"}. Gerar outra invalida a anterior.
        </p>
      )}

      <details className="passo-a-passo" open={!!chave || !ativa}>
        <summary>Como configurar no iPhone (uns 3 minutos)</summary>
        <ol>
          <li>Abra o app <b>Atalhos</b> e vá na aba <b>Automação</b>. Toque em <b>+</b> (Nova Automação).</li>
          <li>Escolha <b>Transação</b>. Em <b>Cartões</b>, marque os cartões da Carteira que você quer acompanhar. Deixe categorias e comerciantes em &quot;Qualquer&quot;.</li>
          <li>Marque <b>Executar Imediatamente</b> (assim não pede confirmação) e toque em <b>Seguinte</b>. Escolha <b>Nova Automação em Branco</b>.</li>
          <li>Adicione a ação <b>Obter Conteúdo do URL</b> e cole o endereço acima. Toque na setinha para abrir as opções: <b>Método</b> = POST.</li>
          <li>Em <b>Cabeçalhos</b>, adicione: chave <code>Authorization</code>, valor <code>Bearer </code> seguido da sua chave (com o espaço depois de Bearer).</li>
          <li>
            Em <b>Corpo da Solicitação</b> = JSON, adicione três campos de texto e, em cada valor, toque e escolha a variável <b>Entrada do Atalho</b>, depois o
            detalhe certo:
            <ul>
              <li><code>valor</code> → Quantia</li>
              <li><code>estabelecimento</code> → Comerciante</li>
              <li><code>cartao</code> → Cartão ou Passe</li>
            </ul>
          </li>
          <li>(Opcional) Adicione <b>Mostrar Notificação</b> com o <b>Conteúdo do URL</b>, para ver &quot;Lançado R$ X em Y&quot; na hora.</li>
          <li>Faça uma compra de teste e confira aqui embaixo.</li>
        </ol>
        <p className="muted">
          O cartão é reconhecido pelo nome: o nome na Carteira precisa ter o nome que você deu aqui
          {cartoes.length ? <> ({cartoes.join(", ")})</> : null}. Se não bater com nenhum cartão de crédito cadastrado, entra como débito e o nome da Carteira
          fica na observação. Os nomes das opções podem mudar um pouco conforme a versão do iOS.
        </p>
      </details>

      <details className="passo-a-passo">
        <summary>Lançar falando com a Siri (Pix, dinheiro e entradas)</summary>
        <p className="muted">
          Para o que o cartão não pega: você fala <b>&quot;E aí Siri, gastei&quot;</b> e dita o gasto. Use a mesma chave acima.
        </p>
        <ol>
          <li>No app <b>Atalhos</b>, aba <b>Atalhos</b>, toque em <b>+</b>. Renomeie o atalho para <b>Gastei</b> (é o nome que você vai falar).</li>
          <li>Adicione a ação <b>Ditar Texto</b> (idioma Português).</li>
          <li>
            Adicione <b>Obter Conteúdo do URL</b> com o endereço abaixo, <b>Método</b> POST, o mesmo cabeçalho <code>Authorization</code> e, em <b>Corpo</b> JSON,
            um campo <code>texto</code> com a variável <b>Texto Ditado</b>.
          </li>
          <li>Adicione <b>Mostrar Notificação</b> com <b>Conteúdo do URL</b>.</li>
          <li>Teste: &quot;E aí Siri, gastei&quot;, espere o sinal e fale o gasto.</li>
        </ol>
        <Copiar rotulo="Endereço para a Siri" valor={url.replace("/transacao", "/lancar")} />
        <p className="muted">Exemplos que funcionam:</p>
        <ul className="exemplos-fala">
          <li>&quot;30 no mercado&quot; (sem dizer a forma, entra como Pix)</li>
          <li>&quot;35,90 de gasolina no débito&quot;</li>
          <li>&quot;almoço 25 em dinheiro&quot;</li>
          <li>&quot;fone 120 reais em 3x no Nubank&quot; (crédito, na fatura do cartão citado)</li>
          <li>&quot;recebi 500 de salário&quot; (vira <b>entrada</b>)</li>
        </ul>
      </details>

      <details className="passo-a-passo">
        <summary>Como configurar no Android (MacroDroid)</summary>
        <p className="muted">
          No Android, um app de automação lê a notificação de compra do banco (&quot;Compra de R$ 32,90 aprovada em UBER...&quot;) e manda para cá. Também pega Pix
          enviado e Pix recebido (vira entrada). Use a mesma chave acima.
        </p>
        <ol>
          <li>Instale o <b>MacroDroid</b> (grátis na Play Store), abra e deixe ele <b>acessar as notificações</b> quando pedir.</li>
          <li>Toque em <b>Adicionar macro</b>. Em <b>Gatilho</b>, escolha <b>Notificação recebida</b> e marque os apps dos seus bancos (Nubank, Inter...).</li>
          <li>
            Em <b>Ação</b>, escolha <b>Requisição HTTP</b>: método <b>POST</b>, o endereço abaixo e o cabeçalho <code>Authorization</code> com <code>Bearer </code> + sua
            chave.
          </li>
          <li>
            No <b>corpo</b> (JSON), crie os campos <code>titulo</code>, <code>texto</code> e <code>app</code> e, em cada um, escolha pelo botão de variáveis o{" "}
            <b>título da notificação</b>, o <b>texto da notificação</b> e o <b>nome do app</b>.
          </li>
          <li>Salve a macro (ex.: &quot;myControl&quot;). Na próxima compra, confira aqui embaixo em &quot;Últimas recebidas&quot;.</li>
        </ol>
        <Copiar rotulo="Endereço para o Android" valor={url.replace("/transacao", "/notificacao")} />
        <p className="muted">
          Para lançar <b>Pix e dinheiro por voz</b> no Android: no MacroDroid, uma macro com gatilho <b>atalho na tela inicial</b>, ação <b>caixa de texto</b> (dita pelo
          microfone do teclado) e a mesma Requisição HTTP para o endereço da Siri, com o campo <code>texto</code>. Os nomes das opções podem mudar um pouco conforme a
          versão do MacroDroid.
        </p>
      </details>

      {recentes.length > 0 && (
        <>
          <h3 className="mt">Últimas recebidas</h3>
          <ul className="lista-simples">
            {recentes.map((r) => (
              <li key={r.id}>
                <Link href={`/gastos/${r.id}`}>
                  <span>
                    <b>{r.descricao}</b>
                    <small className="muted"> · {r.categoria} · {r.cartao ?? NOME_FORMA[r.forma] ?? r.forma} · {r.data.split("-").reverse().join("/")}</small>
                  </span>
                  <span>{brl.format(r.valor)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

"use client";

import { useActionState } from "react";
import { conectarItem, sincronizarAgora, vincularConta, removerItem, type EstadoOF } from "@/app/gastos/cartoes/openfinance-actions";

type Item = { item_id: string; banco: string | null; status: string | null; atualizado_banco: string | null; consentimento_ate: string | null; ultima_sync: string | null; erro: string | null };
type Conta = { account_id: string; item_id: string; nome: string; final: string | null; cartao_id: number | null; limite: number | null; disponivel: number | null; usado: number | null; vencimento: string | null };

const moeda = (v: number | null) => (v == null ? "—" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
const quando = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "ainda não";
// "2027-01-10" é só data: formata direto (com new Date viraria o dia anterior no fuso de Brasília)
const data = (iso: string | null) => {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
};

export default function OpenFinance({ itens, contas, cartoes }: { itens: Item[]; contas: Conta[]; cartoes: { id: number; nome: string }[] }) {
  const [estadoNovo, conectar, conectando] = useActionState<EstadoOF, FormData>(conectarItem, undefined);
  const [estadoSync, sincronizar, sincronizando] = useActionState<EstadoOF, FormData>(async () => sincronizarAgora(), undefined);
  const msg = estadoSync ?? estadoNovo;

  return (
    <section className="card">
      <div className="cabecalho-card">
        <div>
          <h2>Open Finance <span className="tag-beta">beta</span></h2>
          <p className="muted">
            Ligação oficial com o banco pelo Meu Pluggy. Uma vez por dia o myControl confere as compras do cartão, lança o que faltou
            e mostra o limite de verdade. As notificações continuam lançando na hora.
          </p>
        </div>
        {itens.length > 0 && (
          <form action={sincronizar}>
            <button className="btn" disabled={sincronizando}>{sincronizando ? "Conferindo..." : "Conferir agora"}</button>
          </form>
        )}
      </div>

      {msg?.erro && <p className="erro">{msg.erro}</p>}
      {msg?.ok && <p className="sucesso">{msg.ok}</p>}

      {itens.map((i) => {
        const doItem = contas.filter((c) => c.item_id === i.item_id);
        const venceConsentimento = i.consentimento_ate && new Date(i.consentimento_ate).getTime() - Date.now() < 15 * 86400000;
        return (
          <div key={i.item_id} className="of-item">
            <div className="of-topo">
              <strong>{i.banco ?? "Conectando..."}</strong>
              <span className="muted">
                Banco enviou os dados: {quando(i.atualizado_banco)} · conferido: {quando(i.ultima_sync)}
              </span>
            </div>
            {i.erro && <p className="erro">{i.erro}</p>}
            {venceConsentimento && (
              <p className="aviso">A autorização vence em {data(i.consentimento_ate)}. Renove no Meu Pluggy para não parar de atualizar.</p>
            )}
            {doItem.length === 0 && !i.erro && <p className="muted">Nenhum cartão de crédito encontrado nesta conexão.</p>}
            {doItem.map((c) => (
              <div key={c.account_id} className="of-conta">
                <div>
                  <b>{c.nome}{c.final && /\d/.test(c.final) ? ` final ${c.final}` : ""}</b>
                  <span className="muted">
                    Limite {moeda(c.limite)} · disponível {moeda(c.disponivel)}
                    {c.vencimento ? ` · vence ${data(c.vencimento)}` : ""}
                  </span>
                </div>
                <form action={vincularConta} className="of-vinculo">
                  <input type="hidden" name="account_id" value={c.account_id} />
                  <label>
                    Lançar no cartão
                    <select name="cartao_id" defaultValue={c.cartao_id ?? ""} onChange={(e) => e.currentTarget.form?.requestSubmit()}>
                      <option value="">Não lançar (só mostrar o limite)</option>
                      {cartoes.map((k) => (
                        <option key={k.id} value={k.id}>{k.nome}</option>
                      ))}
                    </select>
                  </label>
                </form>
              </div>
            ))}
            <form action={removerItem}>
              <input type="hidden" name="item_id" value={i.item_id} />
              <button className="link-perigo">Desconectar</button>
            </form>
          </div>
        );
      })}

      {itens.length < 5 && (
        <details className="of-novo" open={itens.length === 0}>
          <summary>{itens.length ? "Conectar outro banco" : "Como conectar"}</summary>
          <ol>
            <li>Entre em <b>meu.pluggy.ai</b> e conecte seu banco (cada banco é autorizado separadamente).</li>
            <li>No painel da Pluggy (dashboard.pluggy.ai), abra sua aplicação → <b>Demo</b> → <b>Connect Account</b> e escolha <b>MeuPluggy</b>.</li>
            <li>Em <b>Connected Items</b>, clique no banco e copie o <b>id</b>. Cole aqui embaixo.</li>
          </ol>
          <form action={conectar} className="linha-form">
            <input name="item_id" placeholder="ID do item (ex.: 0a1b2c3d-4e5f-...)" required autoComplete="off" />
            <button className="btn primario" disabled={conectando}>{conectando ? "Conectando..." : "Conectar"}</button>
          </form>
        </details>
      )}
    </section>
  );
}

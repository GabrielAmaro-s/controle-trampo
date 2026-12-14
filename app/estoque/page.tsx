import Link from "next/link";
import Shell from "@/components/Shell";
import { NovoItem } from "@/components/EstoqueForms";
import { exigirUsuario } from "@/lib/auth";
import { listarEstoque, movimentos } from "@/lib/estoque";
import { moeda, dataBR } from "@/lib/format";
import { entrada, ajustar, arquivar } from "./actions";

export const dynamic = "force-dynamic";

const TIPOS: Record<string, string> = { entrada: "Entrada", saida: "Usada", ajuste: "Ajuste" };

export default async function Estoque() {
  const u = await exigirUsuario("profissional");
  const [itens, movs] = await Promise.all([listarEstoque(u.id), movimentos(u.id)]);
  const valor = itens.reduce((a, i) => a + Math.max(0, i.valor), 0);
  const baixos = itens.filter((i) => i.baixo);

  return (
    <Shell ativo="estoque">
      <div className="cabecalho">
        <div>
          <h1>Estoque de peças</h1>
          <p className="muted">{itens.length} peça{itens.length === 1 ? "" : "s"} · {moeda(valor)} parados em estoque</p>
        </div>
      </div>

      {baixos.length > 0 && (
        <p className="aviso">Acabando: {baixos.map((b) => `${b.nome} (${b.quantidade})`).join(", ")}. Hora de repor.</p>
      )}

      <section className="card">
        <h2>Peças</h2>
        {itens.length === 0 ? (
          <p className="vazio">Nenhuma peça ainda. Cadastre abaixo as que você costuma ter guardadas (SSD, memória, fonte, pasta térmica...).</p>
        ) : (
          <ul className="lista-estoque">
            {itens.map((i) => (
              <li key={i.id} className={i.baixo ? "baixo" : ""}>
                <div className="le-topo">
                  <span>
                    <b>{i.nome}</b>
                    <small className="muted"> · custo médio {moeda(i.custo_medio)}</small>
                  </span>
                  <span className={`le-qtd ${i.quantidade <= 0 ? "neg" : ""}`}>{i.quantidade} un.</span>
                </div>
                <details>
                  <summary>Repor ou ajustar</summary>
                  <form action={entrada} className="le-form">
                    <input type="hidden" name="id" value={i.id} />
                    <input name="quantidade" type="number" min={1} placeholder="Qtd" aria-label="Quantidade comprada" required />
                    <input name="custo" inputMode="decimal" placeholder="Custo un." aria-label="Custo unitário" defaultValue={String(i.custo_medio).replace(".", ",")} />
                    <button className="btn pequeno primario">+ Entrada</button>
                  </form>
                  <form action={ajustar} className="le-form">
                    <input type="hidden" name="id" value={i.id} />
                    <input name="quantidade" type="number" min={0} defaultValue={i.quantidade} aria-label="Quantidade contada" />
                    <input name="minimo" type="number" min={0} defaultValue={i.minimo} aria-label="Avisar com" title="Avisar quando chegar nessa quantidade" />
                    <button className="btn pequeno">Corrigir contagem</button>
                  </form>
                  <form action={arquivar}>
                    <input type="hidden" name="id" value={i.id} />
                    <button className="link-mini">Não uso mais esta peça</button>
                  </form>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2>Cadastrar peça</h2>
        <NovoItem />
      </section>

      {movs.length > 0 && (
        <section className="card">
          <h2>Últimas movimentações</h2>
          <ul className="lista-mov">
            {movs.map((m) => (
              <li key={m.id}>
                <span className="muted">{dataBR(m.data)}</span>
                <span>
                  <b>{TIPOS[m.tipo] ?? m.tipo}</b> · {m.nome}
                  {m.servico_id && (
                    <> · <Link href={`/servicos/${m.servico_id}`} className="sublinhado">{m.cliente ?? "serviço"}</Link></>
                  )}
                </span>
                <span className={m.tipo === "saida" || m.quantidade < 0 ? "neg" : "pos"}>
                  {m.tipo === "saida" ? "-" : m.quantidade > 0 ? "+" : ""}
                  {m.quantidade}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Shell>
  );
}

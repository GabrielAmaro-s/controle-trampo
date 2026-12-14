import Link from "next/link";
import Shell from "@/components/Shell";
import { exigirUsuario } from "@/lib/auth";
import { listarClientes } from "@/lib/clientes";
import { moeda, dataBR } from "@/lib/format";

export const dynamic = "force-dynamic";

type SP = Promise<{ q?: string; ordem?: string }>;

export default async function Clientes({ searchParams }: { searchParams: SP }) {
  const u = await exigirUsuario("profissional");
  const sp = await searchParams;
  const ordem = sp.ordem === "valor" || sp.ordem === "qtd" ? sp.ordem : "recentes";
  const lista = await listarClientes(u.id, sp.q, ordem);
  const total = lista.reduce((a, c) => a + c.total, 0);
  const voltaram = lista.filter((c) => c.qtd > 1).length;

  return (
    <Shell ativo="clientes">
      <div className="cabecalho">
        <div>
          <h1>Clientes</h1>
          <p className="muted">
            {lista.length} cliente{lista.length === 1 ? "" : "s"} · {voltaram} voltaram mais de uma vez · {moeda(total)} em serviços
          </p>
        </div>
      </div>

      <form className="card filtros">
        <input name="q" defaultValue={sp.q} placeholder="Buscar cliente ou equipamento" />
        <select name="ordem" defaultValue={ordem} aria-label="Ordenar">
          <option value="recentes">Mais recentes</option>
          <option value="valor">Quem mais gastou</option>
          <option value="qtd">Mais serviços</option>
        </select>
        <button className="btn">Filtrar</button>
      </form>

      <section className="card">
        {lista.length === 0 ? (
          <p className="vazio">Nenhum cliente encontrado.</p>
        ) : (
          <ul className="lista-clientes">
            {lista.map((c) => (
              <li key={c.chave}>
                <Link href={`/clientes/${encodeURIComponent(c.chave)}`}>
                  <span className="lc-avatar">{c.nome.slice(0, 1).toUpperCase()}</span>
                  <span className="lc-info">
                    <b>{c.nome}</b>
                    <small className="muted">
                      {c.qtd} serviço{c.qtd === 1 ? "" : "s"} · último em {dataBR(c.ultimo)}
                      {c.equipamentos.length ? ` · ${c.equipamentos.slice(0, 2).join(", ")}` : ""}
                    </small>
                  </span>
                  <span className="lc-valor">
                    <b>{moeda(c.total)}</b>
                    {c.a_receber > 0 && <small className="neg">deve {moeda(c.a_receber)}</small>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Shell>
  );
}

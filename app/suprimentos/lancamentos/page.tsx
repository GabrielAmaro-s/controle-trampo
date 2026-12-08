import { exigirUsuario } from "@/lib/auth";
import Link from "next/link";
import Shell from "@/components/Shell";
import SubNav from "@/components/gastos/SubNav";
import { sql } from "@/lib/db";
import { limitesMes, mesValido } from "@/lib/gastos";
import { FORMAS, nomeForma, mesLongo } from "@/lib/fatura";
import { moeda, dataBR } from "@/lib/format";

export const dynamic = "force-dynamic";

type Item = {
  id: number;
  data: string;
  descricao: string;
  categoria: string;
  fornecedor: string | null;
  quantidade: number;
  valor: number;
  forma_pagamento: string;
  parcelas: number;
  cartao: string | null;
};

type SP = Promise<{ mes?: string; categoria?: string; forma?: string; fornecedor?: string; q?: string }>;

/** Lista pela data da compra, com o valor cheio (mesmo se parcelado). */
export default async function ComprasEmpresa({ searchParams }: { searchParams: SP }) {
  const u = await exigirUsuario("profissional");
  const sp = await searchParams;
  const mes = mesValido(sp.mes);
  const { de, ate } = limitesMes(mes);
  const todos = await sql<Item>(
    `SELECT s.id,
       TO_CHAR(s.data, 'YYYY-MM-DD') AS data,
       s.descricao,
       s.categoria,
       s.fornecedor,
       s.quantidade::float8          AS quantidade,
       s.valor::float8               AS valor,
       s.forma_pagamento,
       s.parcelas,
       c.nome                        AS cartao
FROM suprimentos s
LEFT JOIN cartoes c
       ON c.id = s.cartao_id
WHERE s.usuario_id = $3
  AND s.data BETWEEN $1 AND $2
ORDER BY s.data DESC, s.id DESC`,
    [de, ate, u.id],
  );
  const categorias = [...new Set(todos.map((l) => l.categoria))].sort();
  const fornecedores = [...new Set(todos.map((l) => l.fornecedor).filter(Boolean) as string[])].sort();
  const q = sp.q?.trim().toLowerCase();
  const itens = todos.filter(
    (l) =>
      (!sp.categoria || l.categoria === sp.categoria) &&
      (!sp.forma || l.forma_pagamento === sp.forma) &&
      (!sp.fornecedor || l.fornecedor === sp.fornecedor) &&
      (!q || `${l.descricao} ${l.categoria} ${l.fornecedor ?? ""}`.toLowerCase().includes(q)),
  );
  const total = itens.reduce((a, l) => a + l.valor, 0);
  const porFornecedor = new Map<string, number>();
  for (const l of itens) porFornecedor.set(l.fornecedor ?? "Sem fornecedor", (porFornecedor.get(l.fornecedor ?? "Sem fornecedor") ?? 0) + l.valor);

  return (
    <Shell ativo="suprimentos">
      <SubNav ativo="lancamentos" mes={mes} modo="empresa" />
      <div className="cabecalho">
        <div>
          <h1>Compras de {mesLongo(mes)}</h1>
          <p className="muted">Pela data da compra e com o valor cheio, mesmo quando parcelado.</p>
        </div>
        <Link href="/suprimentos/novo" className="btn primario">+ Novo suprimento</Link>
      </div>
      <form className="card filtros">
        <input type="month" name="mes" defaultValue={mes} aria-label="Mês" />
        <input name="q" defaultValue={sp.q} placeholder="Buscar" />
        <select name="categoria" defaultValue={sp.categoria ?? ""}>
          <option value="">Todas as categorias</option>
          {categorias.map((c) => <option key={c}>{c}</option>)}
        </select>
        {fornecedores.length > 0 && (
          <select name="fornecedor" defaultValue={sp.fornecedor ?? ""}>
            <option value="">Todos os fornecedores</option>
            {fornecedores.map((f) => <option key={f}>{f}</option>)}
          </select>
        )}
        <select name="forma" defaultValue={sp.forma ?? ""}>
          <option value="">Todas as formas</option>
          {FORMAS.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
        </select>
        <button className="btn">Filtrar</button>
      </form>

      <section className="card">
        <div className="card-topo">
          <p className="muted">{itens.length} compra{itens.length === 1 ? "" : "s"} · total <b>{moeda(total)}</b></p>
          {porFornecedor.size > 1 && (
            <p className="muted pequeno-txt">
              {[...porFornecedor.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([f, v]) => `${f} ${moeda(v)}`).join(" · ")}
            </p>
          )}
        </div>
        {itens.length === 0 ? (
          <p className="vazio">Nenhuma compra neste mês.</p>
        ) : (
          <div className="tabela-sup-wrap">
            <table className="tabela tabela-sup">
              <thead>
                <tr><th>Data</th><th>Item</th><th>Categoria</th><th>Fornecedor</th><th>Pagamento</th><th className="num">Qtd</th><th className="num">Total</th></tr>
              </thead>
              <tbody>
                {itens.map((l) => (
                  <tr key={l.id}>
                    <td data-l="Data">{dataBR(l.data)}</td>
                    <td data-l="Item"><Link href={`/suprimentos/${l.id}`} className="desc">{l.descricao}</Link></td>
                    <td data-l="Categoria" className="muted">{l.categoria}</td>
                    <td data-l="Fornecedor">{l.fornecedor ?? ""}</td>
                    <td data-l="Pagamento" className="muted">
                      {l.forma_pagamento === "credito" && l.cartao ? `Crédito ${l.cartao}${l.parcelas > 1 ? ` ${l.parcelas}x` : ""}` : nomeForma(l.forma_pagamento)}
                    </td>
                    <td data-l="Qtd" className="num muted">{String(l.quantidade).replace(".", ",")}</td>
                    <td data-l="Total" className="num forte">{moeda(l.valor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </Shell>
  );
}

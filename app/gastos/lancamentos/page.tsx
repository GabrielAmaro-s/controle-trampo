import { exigirUsuario } from "@/lib/auth";
import { gerarContasVencidas } from "@/lib/contas-fixas";
import Link from "next/link";
import Shell from "@/components/Shell";
import SubNav from "@/components/gastos/SubNav";
import { ListaGastos } from "@/components/gastos/PainelGastos";
import { lancamentos, limitesMes, mesValido, listarCartoes } from "@/lib/gastos";
import { FORMAS, mesLongo } from "@/lib/fatura";
import { moeda } from "@/lib/format";

export const dynamic = "force-dynamic";

type SP = Promise<{ mes?: string; categoria?: string; forma?: string; cartao?: string; q?: string }>;

export default async function Lancamentos({ searchParams }: { searchParams: SP }) {
  const u = await exigirUsuario("pessoal");
  await gerarContasVencidas(u.id);
  const sp = await searchParams;
  const mes = mesValido(sp.mes);
  const { de, ate } = limitesMes(mes);
  const [todos, cartoes] = await Promise.all([lancamentos(u.id, { de, ate, origem: "pessoal" }), listarCartoes(u.id)]);
  const categorias = [...new Set(todos.map((l) => l.categoria))].sort();
  const q = sp.q?.trim().toLowerCase();
  const itens = todos.filter(
    (l) =>
      (!sp.categoria || l.categoria === sp.categoria) &&
      (!sp.forma || l.forma_pagamento === sp.forma) &&
      (!sp.cartao || String(l.cartao_id) === sp.cartao) &&
      (!q || `${l.descricao} ${l.categoria}`.toLowerCase().includes(q)),
  );
  const total = itens.reduce((a, l) => a + l.valor, 0);

  return (
    <Shell ativo="gastos">
      <SubNav ativo="lancamentos" mes={mes} />
      <div className="cabecalho">
        <h1>Lançamentos de {mesLongo(mes)}</h1>
        <Link href="/gastos/novo" className="btn primario">+ Novo gasto</Link>
      </div>
      <form className="card filtros">
        <input type="month" name="mes" defaultValue={mes} aria-label="Mês" />
        <input name="q" defaultValue={sp.q} placeholder="Buscar" />
        <select name="categoria" defaultValue={sp.categoria ?? ""}>
          <option value="">Todas as categorias</option>
          {categorias.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select name="forma" defaultValue={sp.forma ?? ""}>
          <option value="">Todas as formas</option>
          {FORMAS.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
        </select>
        {cartoes.length > 0 && (
          <select name="cartao" defaultValue={sp.cartao ?? ""}>
            <option value="">Todos os cartões</option>
            {cartoes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        )}
        <button className="btn">Filtrar</button>
      </form>
      <section className="card">
        <div className="card-topo">
          <p className="muted">{itens.length} lançamento{itens.length === 1 ? "" : "s"} · total <b>{moeda(total)}</b></p>
        </div>
        <ListaGastos itens={itens} />
      </section>
    </Shell>
  );
}

import Shell from "@/components/Shell";
import SubNav from "@/components/gastos/SubNav";
import LimitesForm from "@/components/gastos/LimitesForm";
import LimitesMes from "@/components/gastos/LimitesMes";
import { exigirUsuario } from "@/lib/auth";
import { listarLimites, mediaPorCategoria } from "@/lib/limites";
import { CATEGORIAS } from "@/lib/fatura";
import { hoje } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Limites() {
  const u = await exigirUsuario("pessoal");
  const h = hoje();
  const [limites, medias] = await Promise.all([listarLimites(u.id), mediaPorCategoria(u.id, h.slice(0, 7))]);
  return (
    <Shell ativo="gastos">
      <SubNav ativo="limites" />
      <div className="cabecalho">
        <div>
          <h1>Limites por categoria</h1>
          <p className="muted">Defina quanto você quer gastar por mês em cada categoria. O painel mostra uma barra e avisa a partir de 80%.</p>
        </div>
      </div>
      <LimitesMes uid={u.id} mes={h.slice(0, 7)} hoje={h} />
      <section className="card">
        <h2>Limites</h2>
        <p className="muted">A média dos últimos 3 meses ajuda a escolher um valor realista. Deixe vazio para não ter limite.</p>
        <LimitesForm categorias={CATEGORIAS} limites={limites} medias={medias} />
      </section>
    </Shell>
  );
}

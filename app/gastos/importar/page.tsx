import Shell from "@/components/Shell";
import SubNav from "@/components/gastos/SubNav";
import ImportarFatura from "@/components/gastos/ImportarFatura";
import { exigirUsuario } from "@/lib/auth";
import { listarCartoes } from "@/lib/gastos";
import { CATEGORIAS } from "@/lib/fatura";

export const dynamic = "force-dynamic";

export default async function Importar() {
  const u = await exigirUsuario("pessoal");
  const cartoes = await listarCartoes(u.id, true);
  return (
    <Shell ativo="gastos">
      <SubNav ativo="importar" />
      <div className="cabecalho">
        <div>
          <h1>Importar fatura ou extrato</h1>
          <p className="muted">Puxa de uma vez as compras online, no cartão físico e os Pix que não entraram pelo iPhone.</p>
        </div>
      </div>
      <ImportarFatura cartoes={cartoes.map((c) => ({ id: c.id, nome: c.nome }))} categorias={CATEGORIAS} />
    </Shell>
  );
}

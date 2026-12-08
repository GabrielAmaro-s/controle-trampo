import { exigirUsuario } from "@/lib/auth";
import Shell from "@/components/Shell";
import SubNav from "@/components/gastos/SubNav";
import GastoForm from "@/components/gastos/GastoForm";
import { cartoesComFatura, sugestoesGasto } from "@/lib/gastos";
import { hoje } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function NovoSuprimento({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const u = await exigirUsuario("profissional");
  const [{ ok }, cartoes, s] = await Promise.all([searchParams, cartoesComFatura(u.id), sugestoesGasto(u.id, "empresa")]);
  return (
    <Shell ativo="suprimentos">
      <SubNav ativo="novo" modo="empresa" />
      {ok && <p className="sucesso">Suprimento salvo. Pode lançar o próximo.</p>}
      <div className="cabecalho">
        <div>
          <h1>Novo suprimento</h1>
          <p className="muted">Compras para a empresa: ferramentas, material, estoque, software, internet...</p>
        </div>
      </div>
      <GastoForm key={ok ?? "novo"} modo="empresa" hoje={hoje()} cartoes={cartoes} {...s} />
    </Shell>
  );
}

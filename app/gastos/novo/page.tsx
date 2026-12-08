import { exigirUsuario } from "@/lib/auth";
import Shell from "@/components/Shell";
import SubNav from "@/components/gastos/SubNav";
import GastoForm from "@/components/gastos/GastoForm";
import { cartoesComFatura, sugestoesGasto } from "@/lib/gastos";
import { hoje } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function NovoGasto({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const u = await exigirUsuario("pessoal");
  const [{ ok }, cartoes, s] = await Promise.all([searchParams, cartoesComFatura(u.id), sugestoesGasto(u.id)]);
  return (
    <Shell ativo="gastos">
      <SubNav ativo="novo" />
      {ok && <p className="sucesso">Gasto salvo. Pode lançar o próximo.</p>}
      <div className="cabecalho"><h1>Novo gasto</h1></div>
      <GastoForm key={ok ?? "novo"} hoje={hoje()} cartoes={cartoes} {...s} />
    </Shell>
  );
}

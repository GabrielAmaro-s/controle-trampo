import { exigirUsuario } from "@/lib/auth";
import Shell from "@/components/Shell";
import SubNav from "@/components/gastos/SubNav";
import PainelGastos from "@/components/gastos/PainelGastos";
import { lancamentos, historico, limitesMes, mesValido, lucroReal } from "@/lib/gastos";
import { somaMes } from "@/lib/fatura";
import { hoje } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Suprimentos({ searchParams }: { searchParams: Promise<{ mes?: string; ok?: string }> }) {
  const u = await exigirUsuario("profissional");
  const sp = await searchParams;
  const mes = mesValido(sp.mes);
  const lm = limitesMes(mes);
  const la = limitesMes(somaMes(mes, -1));
  const [atual, anterior, hist, lucro] = await Promise.all([
    lancamentos(u.id, { de: lm.de, ate: lm.ate, origem: "empresa" }),
    lancamentos(u.id, { de: la.de, ate: la.ate, origem: "empresa" }),
    historico(u.id, mes, 6, "empresa"),
    lucroReal(u.id, lm.de, lm.ate),
  ]);
  return (
    <Shell ativo="suprimentos">
      <SubNav ativo="painel" mes={mes} modo="empresa" />
      {sp.ok && <p className="sucesso">Suprimento salvo.</p>}
      <PainelGastos
        modo="empresa"
        mes={mes}
        hoje={hoje()}
        atual={atual}
        anterior={anterior}
        historico={hist}
        cartoes={[]}
        lucroServicos={lucro.real}
        lucroBruto={lucro.servicos}
        diasMes={lm.dias}
        diasMesAnterior={la.dias}
      />
    </Shell>
  );
}

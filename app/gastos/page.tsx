import Shell from "@/components/Shell";
import SubNav from "@/components/gastos/SubNav";
import PainelGastos from "@/components/gastos/PainelGastos";
import { lancamentos, historico, limitesMes, mesValido, cartoesComFatura, lucroReal } from "@/lib/gastos";
import { somaMes } from "@/lib/fatura";
import { hoje } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Gastos({ searchParams }: { searchParams: Promise<{ mes?: string; ok?: string }> }) {
  const sp = await searchParams;
  const mes = mesValido(sp.mes);
  const lm = limitesMes(mes);
  const la = limitesMes(somaMes(mes, -1));
  const [atual, anterior, hist, cartoes, servicos] = await Promise.all([
    lancamentos({ de: lm.de, ate: lm.ate, origem: "pessoal" }),
    lancamentos({ de: la.de, ate: la.ate, origem: "pessoal" }),
    historico(mes, 6),
    cartoesComFatura(),
    lucroReal(lm.de, lm.ate),
  ]);
  return (
    <Shell ativo="gastos">
      <SubNav ativo="painel" mes={mes} />
      {sp.ok && <p className="sucesso">Gasto salvo.</p>}
      <PainelGastos
        mes={mes}
        hoje={hoje()}
        atual={atual}
        anterior={anterior}
        historico={hist}
        cartoes={cartoes}
        lucroServicos={servicos.real}
        diasMes={lm.dias}
        diasMesAnterior={la.dias}
      />
    </Shell>
  );
}

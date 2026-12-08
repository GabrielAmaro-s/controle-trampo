import Shell from "@/components/Shell";
import SubNav from "@/components/gastos/SubNav";
import PainelGastos from "@/components/gastos/PainelGastos";
import { lancamentos, historico, limitesMes, mesValido, cartoesComFatura } from "@/lib/gastos";
import { totais } from "@/lib/relatorio";
import { somaMes } from "@/lib/fatura";
import { hoje } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Gastos({ searchParams }: { searchParams: Promise<{ mes?: string; ok?: string }> }) {
  const sp = await searchParams;
  const mes = mesValido(sp.mes);
  const lm = limitesMes(mes);
  const la = limitesMes(somaMes(mes, -1));
  const [atual, anterior, hist, cartoes, servicos] = await Promise.all([
    lancamentos({ de: lm.de, ate: lm.ate }),
    lancamentos({ de: la.de, ate: la.ate }),
    historico(mes, 6),
    cartoesComFatura(),
    totais(lm.de, lm.ate),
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
        lucroServicos={servicos.lucro}
        diasMes={lm.dias}
        diasMesAnterior={la.dias}
      />
    </Shell>
  );
}

import { exigirUsuario } from "@/lib/auth";
import Shell from "@/components/Shell";
import SubNav from "@/components/gastos/SubNav";
import PainelGastos from "@/components/gastos/PainelGastos";
import { lancamentos, historico, limitesMes, mesValido, cartoesComFatura } from "@/lib/gastos";
import { somaMes } from "@/lib/fatura";
import { hoje } from "@/lib/format";
import { entradas, dadosReserva } from "@/lib/financas";
import { calcular } from "@/lib/reserva";
import ContasDoMes from "@/components/gastos/ContasDoMes";
import { gerarContasVencidas } from "@/lib/contas-fixas";
import LimitesMes from "@/components/gastos/LimitesMes";

export const dynamic = "force-dynamic";

export default async function Gastos({ searchParams }: { searchParams: Promise<{ mes?: string; ok?: string }> }) {
  const u = await exigirUsuario("pessoal");
  const sp = await searchParams;
  const mes = mesValido(sp.mes);
  await gerarContasVencidas(u.id);
  const lm = limitesMes(mes);
  const la = limitesMes(somaMes(mes, -1));
  const [atual, anterior, hist, cartoes, entA, entB, res] = await Promise.all([
    lancamentos(u.id, { de: lm.de, ate: lm.ate, origem: "pessoal" }),
    lancamentos(u.id, { de: la.de, ate: la.ate, origem: "pessoal" }),
    historico(u.id, mes, 6),
    cartoesComFatura(u.id),
    entradas(u.id, lm.de, lm.ate),
    entradas(u.id, la.de, la.ate),
    dadosReserva(u.id),
  ]);
  const h = hoje();
  const calc = calcular(res.movimentos, res.taxas, res.pct, h, res.isento);
  const soma = (l: { valor: number }[]) => l.reduce((a, x) => a + x.valor, 0);
  const movMes = res.movimentos.filter((m) => m.data.slice(0, 7) === mes);
  const guardouMes = soma(movMes.filter((m) => m.tipo === "aporte")) - soma(movMes.filter((m) => m.tipo === "resgate"));
  return (
    <Shell ativo="gastos">
      <SubNav ativo="painel" mes={mes} />
      {sp.ok && <p className="sucesso">Gasto salvo.</p>}
      <ContasDoMes uid={u.id} />
      <LimitesMes uid={u.id} mes={mes} hoje={hoje()} />
      <PainelGastos
        mes={mes}
        hoje={h}
        entradas={{ atual: soma(entA), anterior: soma(entB) }}
        reserva={{ saldo: calc.saldoBruto, rendeuMes: calc.rendimentoPorMes.get(mes) ?? 0, guardouMes, existe: res.movimentos.length > 0 }}
        atual={atual}
        anterior={anterior}
        historico={hist}
        cartoes={cartoes}
        diasMes={lm.dias}
        diasMesAnterior={la.dias}
      />
    </Shell>
  );
}

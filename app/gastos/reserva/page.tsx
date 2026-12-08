import { exigirUsuario } from "@/lib/auth";
import Shell from "@/components/Shell";
import SubNav from "@/components/gastos/SubNav";
import ReservaPainel from "@/components/financas/ReservaPainel";
import { dadosReserva } from "@/lib/financas";
import { hoje } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Reserva({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const u = await exigirUsuario("pessoal");
  const [{ ok }, d] = await Promise.all([searchParams, dadosReserva(u.id)]);
  return (
    <Shell ativo="gastos">
      <SubNav ativo="reserva" />
      {ok && <p className="sucesso">Movimentação registrada.</p>}
      <div className="cabecalho">
        <div>
          <h1>Reserva de emergência</h1>
          <p className="muted">Quanto tem guardado e quanto está rendendo, sem precisar abrir o banco.</p>
        </div>
      </div>
      <ReservaPainel movimentos={d.movimentos} taxas={d.taxas} pct={d.pct} isento={d.isento} hoje={hoje()} />
    </Shell>
  );
}

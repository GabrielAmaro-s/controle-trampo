import { NextResponse } from "next/server";
import { rodarAvisos } from "@/lib/avisos";
import { sincronizarTodos } from "@/lib/openfinance";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Chamado uma vez por dia pelo agendamento da Vercel (vercel.json → crons).
 * Com CRON_SECRET definido, a Vercel manda "Authorization: Bearer <CRON_SECRET>" e só isso é aceito.
 * Sem ele, aceita só o agendador da Vercel. Rodar de novo não duplica avisos (cada um sai uma vez).
 */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  const ok = segredo ? auth === `Bearer ${segredo}` : (req.headers.get("user-agent") ?? "").startsWith("vercel-cron");
  if (!ok) return new NextResponse("Não autorizado", { status: 401 });
  // primeiro o Open Finance, para os avisos do dia já contarem as compras que ele trouxe
  const openFinance = await sincronizarTodos().catch((e: unknown) => [{ erro: String(e) }]);
  const r = await rodarAvisos();
  return NextResponse.json({ ...r, openFinance });
}

import { renderToBuffer } from "@react-pdf/renderer";
import ReciboPdf from "@/components/ReciboPdf";
import { sql, SELECT_SERVICO, type Servico } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { usaProfissional } from "@/lib/jwt";
import { dadosEmissor, numeroRecibo, valorPorExtenso } from "@/lib/recibo";
import { hoje } from "@/lib/format";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await usuarioAtual();
  if (!u || !usaProfissional(u.modulos)) return new Response("Não autorizado", { status: 401 });
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return new Response("Serviço inválido", { status: 400 });

  const [servico] = await sql<Servico>(`${SELECT_SERVICO}\n  AND id = $2`, [u.id, id]);
  if (!servico) return new Response("Serviço não encontrado", { status: 404 });

  const [numero, emissor] = await Promise.all([numeroRecibo(u.id, id), dadosEmissor(u.id, u.nome)]);
  const pdf = await renderToBuffer(
    ReciboPdf({
      numero: numero ?? 0,
      emissao: hoje(),
      emissor,
      servico,
      extenso: valorPorExtenso(servico.total),
    }),
  );

  const titulo = servico.pago ? "Recibo" : "Comprovante";
  const nomeArquivo = `${titulo} ${String(numero).padStart(4, "0")} - ${servico.cliente}`.replace(/[^\p{L}\p{N} ._-]/gu, "").slice(0, 80) + ".pdf";
  const baixar = new URL(req.url).searchParams.get("baixar") === "1";
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${baixar ? "attachment" : "inline"}; filename="recibo.pdf"; filename*=UTF-8''${encodeURIComponent(nomeArquivo)}`,
      "Cache-Control": "private, no-store",
    },
  });
}

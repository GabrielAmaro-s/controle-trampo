import { usuarioAtual } from "@/lib/auth";
import { usaProfissional } from "@/lib/jwt";
import { dadosEmissor } from "@/lib/recibo";
import { buscarOrcamento } from "@/lib/orcamentos";
import { registrarFontesPdf } from "@/lib/pdf-fontes";
import { criarOrcamentoPdf } from "@/components/OrcamentoPdf";
import type * as ReactPdf from "@react-pdf/renderer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await usuarioAtual();
  if (!u || !usaProfissional(u.modulos)) return new Response("Não autorizado", { status: 401 });
  const o = await buscarOrcamento(u.id, Number((await params).id));
  if (!o) return new Response("Orçamento não encontrado", { status: 404 });
  const emissor = await dadosEmissor(u.id, u.nome);
  await registrarFontesPdf();
  const R: typeof ReactPdf = await import(/* webpackIgnore: true */ "@react-pdf/renderer");
  const pdf = await R.renderToBuffer(criarOrcamentoPdf(R)({ o, emissor }));
  const arquivo = `Orçamento ${String(o.numero).padStart(4, "0")} - ${o.cliente}`.replace(/[^\p{L}\p{N} ._-]/gu, "").slice(0, 80) + ".pdf";
  const baixar = new URL(req.url).searchParams.get("baixar") === "1";
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${baixar ? "attachment" : "inline"}; filename="orcamento.pdf"; filename*=UTF-8''${encodeURIComponent(arquivo)}`,
      "Cache-Control": "private, no-store",
    },
  });
}

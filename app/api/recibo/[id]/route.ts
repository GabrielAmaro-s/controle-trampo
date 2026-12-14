import { sql, SELECT_SERVICO, type Servico } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { usaProfissional } from "@/lib/jwt";
import { dadosEmissor, numeroRecibo, valorPorExtenso } from "@/lib/recibo";
import { hoje } from "@/lib/format";
import { payloadPix, qrPng, normalizarChave } from "@/lib/pix";
import { registrarFontesPdf } from "@/lib/pdf-fontes";
import { criarReciboPdf } from "@/components/ReciboPdf";
import type * as ReactPdf from "@react-pdf/renderer";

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
  const copiaCola = !servico.pago && emissor.pix
    ? payloadPix({ chave: emissor.pix, nome: emissor.nome, cidade: emissor.cidade, valor: servico.total, referencia: `SERV${servico.id}` })
    : null;
  const pix = copiaCola ? { qr: await qrPng(copiaCola), copiaCola, chave: normalizarChave(emissor.pix) ?? emissor.pix } : null;
  // as fontes precisam estar registradas ANTES de a biblioteca de PDF ser carregada
  await registrarFontesPdf();
  // import nativo: fora do empacotamento do Next, que pré-carrega todos os módulos ao iniciar
  const R: typeof ReactPdf = await import(/* webpackIgnore: true */ "@react-pdf/renderer");
  const ReciboPdf = criarReciboPdf(R);
  const pdf = await R.renderToBuffer(
    ReciboPdf({
      numero: numero ?? 0,
      emissao: hoje(),
      emissor,
      servico,
      extenso: valorPorExtenso(servico.total),
      pix,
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

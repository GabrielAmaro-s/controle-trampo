import Link from "next/link";
import { notFound } from "next/navigation";
import Shell from "@/components/Shell";
import ServicoForm from "@/components/ServicoForm";
import BotaoExcluir from "@/components/BotaoExcluir";
import { exigirUsuario } from "@/lib/auth";
import { sql, SELECT_SERVICO, type Servico } from "@/lib/db";
import { sugestoes } from "@/lib/sugestoes";
import { hoje, moeda } from "@/lib/format";
import CobrarPix from "@/components/CobrarPix";
import { dadosEmissor } from "@/lib/recibo";
import { payloadPix, qrSvg, normalizarChave } from "@/lib/pix";

export const dynamic = "force-dynamic";

export default async function Editar({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ recibo?: string }> }) {
  const u = await exigirUsuario("profissional");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [[servico], s, cfg, { recibo }] = await Promise.all([
    sql<Servico>(`${SELECT_SERVICO}\n  AND id = $2`, [u.id, id]),
    sugestoes(u.id),
    sql(`SELECT 1\nFROM config\nWHERE usuario_id = $1\n  AND chave = 'recibo_nome'`, [u.id]),
    searchParams,
  ]);
  if (!servico) notFound();
  const pdf = `/api/recibo/${servico.id}`;
  let pix: { svg: string; copiaCola: string; chave: string } | null = null;
  let semChavePix = false;
  if (!servico.pago && servico.total > 0) {
    const em = await dadosEmissor(u.id, u.nome ?? null);
    const copiaCola = em.pix ? payloadPix({ chave: em.pix, nome: em.nome, cidade: em.cidade, valor: servico.total, referencia: `SERV${servico.id}` }) : null;
    if (copiaCola) pix = { svg: await qrSvg(copiaCola), copiaCola, chave: normalizarChave(em.pix) ?? em.pix };
    else semChavePix = true;
  }
  return (
    <Shell ativo="servicos">
      {recibo && (
        <p className="sucesso">
          Serviço salvo. <a href={pdf} target="_blank" rel="noopener" className="sublinhado"><b>Abrir o recibo em PDF</b></a>
        </p>
      )}
      <div className="cabecalho">
        <div>
          <h1>Editar serviço</h1>
          {servico.recibo_numero ? <p className="muted">Recibo Nº {String(servico.recibo_numero).padStart(4, "0")} já emitido</p> : null}
        </div>
        <div className="acoes">
          <a href={pdf} target="_blank" rel="noopener" className="btn primario btn-recibo">🧾 {servico.pago ? "Recibo" : "Comprovante"} em PDF</a>
          <a href={`${pdf}?baixar=1`} className="btn">Baixar</a>
          <BotaoExcluir id={servico.id} />
        </div>
      </div>
      {cfg.length === 0 && (
        <p className="aviso">
          Antes do primeiro recibo, preenche teu nome, CPF/CNPJ e telefone em <Link href="/conta#recibo" className="sublinhado">Minha conta → Dados do recibo</Link>.
        </p>
      )}
      {pix && <CobrarPix svg={pix.svg} copiaCola={pix.copiaCola} chave={pix.chave} valor={moeda(servico.total)} />}
      {semChavePix && (
        <p className="muted pequeno-txt">
          Dica: cadastra tua chave Pix em <Link href="/conta#recibo" className="sublinhado">Minha conta → Dados do recibo</Link> para cobrar com QR Code.
        </p>
      )}
      <ServicoForm servico={servico} hoje={hoje()} {...s} />
    </Shell>
  );
}

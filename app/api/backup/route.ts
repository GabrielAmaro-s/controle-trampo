import { usuarioAtual } from "@/lib/auth";
import { abasDoBackup } from "@/lib/backup";
import { hoje } from "@/lib/format";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FMT = { moeda: '"R$" #,##0.00;[Red]-"R$" #,##0.00', data: "dd/mm/yyyy", pct: '0.00"%"', num: "0" } as const;

export async function GET() {
  const u = await usuarioAtual();
  if (!u) return new Response("Não autorizado", { status: 401 });
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "myControl";
  wb.created = new Date();

  const resumo = wb.addWorksheet("Sobre"); // primeira aba
  const abas = await abasDoBackup(u);
  for (const a of abas) {
    const ws = wb.addWorksheet(a.nome, { views: [{ state: "frozen", ySplit: 1 }] });
    ws.columns = a.colunas.map((c) => ({ header: c.titulo, key: c.campo, width: c.largura ?? (c.tipo === "moeda" ? 15 : c.tipo === "data" ? 12 : 12) }));
    for (const l of a.linhas) {
      const linha: Record<string, unknown> = {};
      for (const c of a.colunas) {
        const v = l[c.campo];
        if (v === null || v === undefined) linha[c.campo] = null;
        else if (c.tipo === "moeda" || c.tipo === "pct" || c.tipo === "num") linha[c.campo] = Number(v);
        else if (c.tipo === "data") linha[c.campo] = v instanceof Date ? new Date(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate())) : new Date(String(v).slice(0, 10) + "T00:00:00Z");
        else if (c.tipo === "simnao") linha[c.campo] = v ? "Sim" : "Não";
        else linha[c.campo] = String(v);
      }
      ws.addRow(linha);
    }
    a.colunas.forEach((c, i) => {
      const fmt = c.tipo in FMT ? FMT[c.tipo as keyof typeof FMT] : undefined;
      if (fmt) ws.getColumn(i + 1).numFmt = fmt;
    });
    const cab = ws.getRow(1);
    cab.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cab.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } };
    cab.alignment = { vertical: "middle" };
    cab.height = 20;
    if (a.linhas.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: a.colunas.length } };
  }
  resumo.columns = [{ width: 28 }, { width: 50 }];
  resumo.addRows([["Backup do myControl"], ["Gerado em", new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })], ["Conta", u.email], [], ...abas.map((a) => [a.nome, `${a.linhas.length} linha${a.linhas.length === 1 ? "" : "s"}`])]);
  resumo.getCell("A1").font = { bold: true, size: 14 };

  const buf = await wb.xlsx.writeBuffer();
  return new Response(new Uint8Array(buf as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="mycontrol-backup-${hoje()}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}

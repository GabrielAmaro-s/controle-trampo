import { sql } from "@/lib/db";
import { cartoesComFatura, faturasDoCartao } from "@/lib/gastos";
import { datasFatura, somaMes } from "@/lib/fatura";
import { hoje, diffDias, moeda, addDias } from "@/lib/format";
import { avisar, type Aviso } from "@/lib/push";
import { usaPessoal, usaProfissional, type Modulos } from "@/lib/jwt";

/** Avisos do dia de um usuário (rodam uma vez por dia pelo agendamento da Vercel). */
export async function avisosDoDia(uid: number, modulos: Modulos, h = hoje()): Promise<Aviso[]> {
  const out: Aviso[] = [];
  const diaSemana = new Date(h + "T12:00:00Z").getUTCDay(); // 0 = domingo

  if (usaPessoal(modulos)) {
    for (const c of await cartoesComFatura(uid)) {
      const faltaFechar = diffDias(h, c.fechamento_atual);
      if (faltaFechar === 1 && c.fatura_atual > 0)
        out.push({ titulo: `Fatura do ${c.nome} fecha amanhã`, corpo: `Até agora: ${moeda(c.fatura_atual)}. Compras a partir de amanhã vão para a próxima.`, url: "/gastos/cartoes", chave: `fecha:${c.id}:${c.comp_atual}` });
      const anterior = somaMes(c.comp_atual, -1);
      const venc = datasFatura(anterior, c.dia_fechamento, c.dia_vencimento).vencimento;
      const faltaVencer = diffDias(h, venc);
      if (faltaVencer !== 2 && faltaVencer !== 0) continue;
      const f = (await faturasDoCartao(uid, c)).find((x) => x.competencia === anterior);
      const fechada = f && !f.paga ? f.total : 0;
      if (fechada > 0.009)
        out.push({
          titulo: faltaVencer === 0 ? `Fatura do ${c.nome} vence hoje` : `Fatura do ${c.nome} vence em 2 dias`,
          corpo: `Valor: ${moeda(fechada)}. Depois de pagar, marca como paga no myControl.`,
          url: "/gastos/cartoes",
          chave: `vence:${c.id}:${anterior}:${faltaVencer}`,
        });
    }
    if (diaSemana === 0) {
      const de = addDias(h, -6);
      const [s] = await sql<{ total: number; qtd: number }>(
        `SELECT COALESCE(SUM(valor), 0)::float8 AS total,
       COUNT(*)::int                  AS qtd
FROM gastos
WHERE usuario_id = $1
  AND data BETWEEN $2 AND $3`,
        [uid, de, h],
      );
      if (s.qtd > 0) out.push({ titulo: "Resumo da semana", corpo: `Tu gastou ${moeda(s.total)} em ${s.qtd} lançamento${s.qtd === 1 ? "" : "s"} nos últimos 7 dias.`, url: "/gastos", chave: `semana:${h}` });
    }
  }

  if (usaProfissional(modulos) && diaSemana === 1) {
    const [r] = await sql<{ total: number; qtd: number }>(
      `SELECT COALESCE(SUM(valor_peca + valor_servico), 0)::float8 AS total,
       COUNT(*)::int                                         AS qtd
FROM servicos
WHERE usuario_id = $1
  AND NOT pago
  AND data <= $2`,
      [uid, addDias(h, -15)],
    );
    if (r.qtd > 0) out.push({ titulo: "Serviços a receber", corpo: `${r.qtd} serviço${r.qtd === 1 ? "" : "s"} sem pagamento há mais de 15 dias: ${moeda(r.total)}.`, url: "/servicos?status=pendente", chave: `receber:${h}` });
  }
  return out;
}

export async function rodarAvisos(): Promise<{ usuarios: number; enviados: number }> {
  const us = await sql<{ id: number; modulos: Modulos }>(
    `SELECT DISTINCT u.id,
       u.modulos
FROM usuarios AS u
JOIN push_inscricoes AS p
  ON p.usuario_id = u.id`,
  );
  let enviados = 0;
  for (const u of us) for (const a of await avisosDoDia(u.id, u.modulos)) enviados += await avisar(u.id, a);
  return { usuarios: us.length, enviados };
}

import { exigirUsuario } from "@/lib/auth";
import { notFound } from "next/navigation";
import Shell from "@/components/Shell";
import SubNav from "@/components/gastos/SubNav";
import GastoForm, { type GastoEdicao } from "@/components/gastos/GastoForm";
import BotaoExcluir from "@/components/BotaoExcluir";
import { excluirGasto } from "@/app/gastos/actions";
import { sql } from "@/lib/db";
import { cartoesComFatura, sugestoesGasto } from "@/lib/gastos";
import { hoje } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function EditarGasto({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigirUsuario("pessoal");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [[gasto], cartoes, s] = await Promise.all([
    sql<GastoEdicao>(
      `SELECT id,
       TO_CHAR(data, 'YYYY-MM-DD') AS data,
       descricao,
       categoria,
       valor::float8               AS valor,
       forma_pagamento,
       cartao_id,
       parcelas,
       observacao
FROM gastos
WHERE id = $1
  AND usuario_id = $2`,
      [id, u.id],
    ),
    cartoesComFatura(u.id, false),
    sugestoesGasto(u.id),
  ]);
  if (!gasto) notFound();
  return (
    <Shell ativo="gastos">
      <SubNav ativo="lancamentos" />
      <div className="cabecalho">
        <h1>Editar gasto</h1>
        <BotaoExcluir id={gasto.id} acao={excluirGasto} />
      </div>
      <GastoForm gasto={gasto} hoje={hoje()} cartoes={cartoes} {...s} />
    </Shell>
  );
}

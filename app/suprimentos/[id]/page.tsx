import { exigirUsuario } from "@/lib/auth";
import { notFound } from "next/navigation";
import Shell from "@/components/Shell";
import SubNav from "@/components/gastos/SubNav";
import GastoForm, { type GastoEdicao } from "@/components/gastos/GastoForm";
import BotaoExcluir from "@/components/BotaoExcluir";
import { excluirSuprimento } from "@/app/gastos/actions";
import { sql } from "@/lib/db";
import { cartoesComFatura, sugestoesGasto } from "@/lib/gastos";
import { hoje } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function EditarSuprimento({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigirUsuario("profissional");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [[item], cartoes, s] = await Promise.all([
    sql<GastoEdicao>(
      `SELECT id,
       TO_CHAR(data, 'YYYY-MM-DD') AS data,
       descricao,
       categoria,
       valor::float8               AS valor,
       forma_pagamento,
       cartao_id,
       parcelas,
       observacao,
       fornecedor,
       quantidade::float8          AS quantidade
FROM suprimentos
WHERE id = $1
  AND usuario_id = $2`,
      [id, u.id],
    ),
    cartoesComFatura(u.id, false),
    sugestoesGasto(u.id, "empresa"),
  ]);
  if (!item) notFound();
  return (
    <Shell ativo="suprimentos">
      <SubNav ativo="lancamentos" modo="empresa" />
      <div className="cabecalho">
        <h1>Editar suprimento</h1>
        <BotaoExcluir id={item.id} acao={excluirSuprimento} />
      </div>
      <GastoForm modo="empresa" gasto={item} hoje={hoje()} cartoes={cartoes} {...s} />
    </Shell>
  );
}

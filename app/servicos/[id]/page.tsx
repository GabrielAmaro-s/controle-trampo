import { notFound } from "next/navigation";
import Shell from "@/components/Shell";
import ServicoForm from "@/components/ServicoForm";
import BotaoExcluir from "@/components/BotaoExcluir";
import { sql, SELECT_SERVICO, type Servico } from "@/lib/db";
import { sugestoes } from "@/lib/sugestoes";
import { hoje } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Editar({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [[servico], s] = await Promise.all([sql<Servico>(`${SELECT_SERVICO}\nWHERE id = $1`, [id]), sugestoes()]);
  if (!servico) notFound();
  return (
    <Shell ativo="servicos">
      <div className="cabecalho">
        <h1>Editar serviço</h1>
        <BotaoExcluir id={servico.id} />
      </div>
      <ServicoForm servico={servico} hoje={hoje()} {...s} />
    </Shell>
  );
}

import Shell from "@/components/Shell";
import ServicoForm from "@/components/ServicoForm";
import { sugestoes } from "@/lib/sugestoes";
import { hoje } from "@/lib/format";
import { listarEstoque } from "@/lib/estoque";

export const dynamic = "force-dynamic";

import { exigirUsuario } from "@/lib/auth";

export default async function Novo({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const u = await exigirUsuario("profissional");
  const [{ ok }, s, estoque] = await Promise.all([searchParams, sugestoes(u.id), listarEstoque(u.id)]);
  return (
    <Shell ativo="novo">
      {ok && <p className="sucesso">Serviço salvo. Pode cadastrar o próximo.</p>}
      <div className="cabecalho"><h1>Novo serviço</h1></div>
      <ServicoForm key={ok ?? "novo"} hoje={hoje()} {...s} estoque={estoque} />
    </Shell>
  );
}

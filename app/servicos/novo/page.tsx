import Shell from "@/components/Shell";
import ServicoForm from "@/components/ServicoForm";
import { sugestoes } from "@/lib/sugestoes";
import { hoje } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Novo({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const [{ ok }, s] = await Promise.all([searchParams, sugestoes()]);
  return (
    <Shell ativo="novo">
      {ok && <p className="sucesso">Serviço salvo. Pode cadastrar o próximo.</p>}
      <div className="cabecalho"><h1>Novo serviço</h1></div>
      <ServicoForm key={ok ? Date.now() : "novo"} hoje={hoje()} {...s} />
    </Shell>
  );
}

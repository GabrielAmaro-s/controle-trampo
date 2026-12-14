import Shell from "@/components/Shell";
import OrcamentoForm from "@/components/OrcamentoForm";
import { exigirUsuario } from "@/lib/auth";
import { sugestoes } from "@/lib/sugestoes";
import { hoje } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function NovoOrcamento() {
  const u = await exigirUsuario("profissional");
  const s = await sugestoes(u.id);
  return (
    <Shell ativo="orcamentos">
      <h1>Novo orçamento</h1>
      <OrcamentoForm hoje={hoje()} clientes={s.clientes} acrescimoPadrao={s.acrescimoPadrao} />
    </Shell>
  );
}

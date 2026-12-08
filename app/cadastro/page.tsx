import Link from "next/link";
import { redirect } from "next/navigation";
import CadastroForm from "@/components/CadastroForm";
import { cadastroAberto } from "@/app/actions";
import { usuarioAtual } from "@/lib/auth";
import { inicioDe } from "@/lib/jwt";

export const dynamic = "force-dynamic";

export default async function Cadastro() {
  const u = await usuarioAtual();
  if (u) redirect(inicioDe(u.modulos));
  return (
    <main className="auth">
      {(await cadastroAberto()) ? (
        <CadastroForm />
      ) : (
        <div className="card">
          <div className="logo grande">⚙</div>
          <h1>Cadastros fechados</h1>
          <p className="sub">No momento não estamos aceitando novas contas.</p>
          <p className="rodape"><Link href="/login">Voltar para o login</Link></p>
        </div>
      )}
    </main>
  );
}

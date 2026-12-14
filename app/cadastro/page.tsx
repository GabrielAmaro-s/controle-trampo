import Link from "next/link";
import { redirect } from "next/navigation";
import CadastroForm from "@/components/CadastroForm";
import { cadastroAberto } from "@/app/actions";
import { usuarioAtual } from "@/lib/auth";
import { inicioDe } from "@/lib/jwt";
import { Marca } from "@/components/Logo";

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
          <div className="auth-marca"><Marca tamanho={44} escuro={false} /></div>
          <h1>Cadastros fechados</h1>
          <p className="sub">No momento não estamos abrindo novas contas. Se você recebeu um convite, peça um novo link para quem indicou.</p>
          <p className="rodape"><Link href="/login">Voltar para o login</Link></p>
        </div>
      )}
    </main>
  );
}

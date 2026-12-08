import { redirect } from "next/navigation";
import LoginForm from "@/components/LoginForm";
import { cadastroAberto } from "@/app/actions";
import { usuarioAtual } from "@/lib/auth";
import { inicioDe } from "@/lib/jwt";

export const dynamic = "force-dynamic";

export default async function Login() {
  const u = await usuarioAtual();
  if (u) redirect(inicioDe(u.modulos));
  return (
    <main className="auth">
      <LoginForm cadastroAberto={await cadastroAberto()} />
    </main>
  );
}

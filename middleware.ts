import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, lerSessao, moduloDaRota, inicioDe, usaPessoal, usaProfissional } from "@/lib/jwt";

const PUBLICAS = ["/login", "/cadastro", "/api/saude", "/api/integracao", "/api/v1", "/acompanhar", "/api/cron", "/sw.js"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLICAS.some((p) => pathname === p || pathname.startsWith(p + "/"))) return NextResponse.next();

  const sessao = await lerSessao(req.cookies.get(COOKIE)?.value);
  const ir = (destino: string) => {
    const url = req.nextUrl.clone();
    url.pathname = destino;
    url.search = "";
    return NextResponse.redirect(url);
  };
  if (!sessao) {
    const r = ir("/login");
    r.cookies.delete(COOKIE);
    return r;
  }

  const modulo = moduloDaRota(pathname);
  if (modulo === "pessoal" && !usaPessoal(sessao.mod)) return ir(inicioDe(sessao.mod));
  if (modulo === "profissional" && !usaProfissional(sessao.mod)) return ir(inicioDe(sessao.mod));
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};

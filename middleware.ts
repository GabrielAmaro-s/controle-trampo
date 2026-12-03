import { NextResponse, type NextRequest } from "next/server";
import { tokenEsperado, COOKIE } from "@/lib/auth";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/login") || pathname === "/api/saude") return NextResponse.next();

  const esperado = await tokenEsperado();
  if (esperado && req.cookies.get(COOKIE)?.value === esperado) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};

"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { numero } from "@/lib/format";
import { exigirUsuario } from "@/lib/auth";
import { CATEGORIAS } from "@/lib/fatura";

export async function salvarLimites(_: unknown, form: FormData): Promise<{ ok?: string }> {
  const u = await exigirUsuario("pessoal");
  let n = 0;
  for (const cat of CATEGORIAS) {
    const v = numero(form.get(`lim_${cat}`));
    if (v > 0) {
      n++;
      await sql(
        `INSERT INTO limites_categoria (usuario_id, categoria, valor)
VALUES ($1, $2, $3)
ON CONFLICT (usuario_id, categoria) DO UPDATE
SET valor = EXCLUDED.valor`,
        [u.id, cat, v],
      );
    } else await sql(`DELETE FROM limites_categoria\nWHERE usuario_id = $1\n  AND categoria = $2`, [u.id, cat]);
  }
  revalidatePath("/gastos", "layout");
  return { ok: n ? `${n} limite${n === 1 ? "" : "s"} salvo${n === 1 ? "" : "s"}.` : "Limites removidos." };
}

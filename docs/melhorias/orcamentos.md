# Orçamentos

Branch: `feat/orcamentos`

## O que faz
- Nova tela **Orçamentos** (menu do computador e "Mais" no celular).
- Cria orçamento com cliente, equipamento, o que vai ser feito, peça (custo + acréscimo, igual ao serviço), mão de obra, validade em dias e observação. Mostra o total e o lucro previsto.
- **PDF do orçamento** com número sequencial (Nº 0001, 0002...), teus dados do recibo, itens, total, "válido até", aviso de que o valor pode mudar se aparecer outro defeito, e linhas de assinatura (tua e "Aprovado por ...").
- Quando o cliente responde:
  - **"Aprovado: virar serviço"** cria o serviço como "a receber", com os mesmos valores, e abre a tela dele. A observação do serviço guarda o número do orçamento.
  - **"Recusado"** marca como recusado (dá para reabrir).
- A lista mostra a situação (aguardando, aprovado, recusado, **vencido** quando passou da validade sem resposta), quanto está aguardando resposta e a **taxa de aprovação**.

## Mudanças técnicas
- Banco (automático): tabela nova `orcamentos` (numeração própria por usuário, ligação opcional com o serviço gerado).
- `lib/orcamentos.ts`, `app/orcamentos/*` (lista, novo, detalhe, ações), `components/OrcamentoForm.tsx`, `components/OrcamentoPdf.tsx`, `app/api/orcamento/[id]/route.ts` (PDF, mesmo esquema de fontes do recibo).
- Menu: `Shell.tsx`, `BarraMobile.tsx`; rotas protegidas como módulo profissional em `lib/jwt.ts`.

## Testado
Criar orçamento, PDF (200, conferido visualmente), aprovar (virou serviço com custo e "a receber"), lista com filtros.

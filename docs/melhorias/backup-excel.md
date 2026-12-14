# Backup em Excel

Branch: `feat/backup-excel`

## O que faz
- Em **Minha conta → Backup**: botão **"Baixar backup (Excel)"**.
- Gera um `.xlsx` (`mycontrol-backup-AAAA-MM-DD.xlsx`) com:
  - **Sobre**: data do backup, conta e quantas linhas tem cada aba;
  - **Serviços** (com total, lucro, pago, nº do recibo), **Suprimentos**, **Gastos pessoais**, **Entradas**, **Reserva**, **Cartões**.
- Só entram as abas dos módulos que a conta usa (pessoal, profissional ou os dois).
- Datas como data de verdade (dá para filtrar e ordenar), valores em reais, cabeçalho fixo com filtro em cada aba.
- Abre no Excel, Google Planilhas e Numbers.

## Mudanças técnicas
- `lib/backup.ts`: lista das abas (consulta + colunas). Para uma tabela nova entrar no backup, é só acrescentar um item na lista.
- `app/api/backup/route.ts` (precisa estar logado; só exporta os dados da própria conta).
- Dependência nova: `exceljs` (marcada em `serverExternalPackages` no `next.config.ts`).
- Sem mudança no banco.

## Testado
Download pela tela, arquivo aberto e conferido: 7 abas, datas em `dd/mm/aaaa`, valores em `R$`.

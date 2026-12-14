# Clientes com histórico

Branch: `feat/clientes`

## O que faz
- Nova tela **Clientes** (menu do computador e menu "Mais" do celular).
- Lista todos os clientes com quantos serviços fizeram, quanto já gastaram, último serviço, equipamentos e quanto ainda devem.
- Busca por nome ou equipamento e ordenação por mais recentes, quem mais gastou ou mais serviços.
- A ficha do cliente mostra: serviços, ticket médio, total pago, lucro, a receber, **quantos serviços ainda estão na garantia** (com a data de fim), equipamentos e o histórico completo.

## Como funciona
Não tem cadastro separado: os clientes saem dos próprios serviços. Nomes iguais (ignorando maiúsculas e espaços nas pontas) contam como o mesmo cliente. Se o mesmo cliente foi escrito de dois jeitos ("Joao" e "João"), ele aparece duas vezes; é só corrigir o nome nos serviços.

## Mudanças técnicas
- Sem mudança no banco.
- `lib/clientes.ts` (consultas agrupadas), `app/clientes/page.tsx`, `app/clientes/[nome]/page.tsx`.
- Menu: `Shell.tsx` (computador), `BarraMobile.tsx` (celular), rota protegida como módulo profissional em `lib/jwt.ts`, ícone `IcClientes`.

## Testado
Lista, busca, ficha do cliente com garantia, menu "Mais" no celular (390 px).

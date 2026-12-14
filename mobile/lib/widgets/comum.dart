import 'package:flutter/material.dart';

import '../formato.dart';
import '../tema.dart';

void avisar(BuildContext context, String mensagem, {bool erro = false}) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(mensagem), backgroundColor: erro ? corNegativo : null));
}

/// Logo do myControl (ícone + nome).
class Marca extends StatelessWidget {
  const Marca({super.key, this.tamanho = 44});
  final double tamanho;

  @override
  Widget build(BuildContext context) {
    final escuro = Theme.of(context).brightness == Brightness.dark;
    return Row(mainAxisSize: MainAxisSize.min, children: [
      Container(
        width: tamanho,
        height: tamanho,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(tamanho / 4),
          gradient: const LinearGradient(colors: [corMarcaClara, Color(0xFF0F5F58)], begin: Alignment.topLeft, end: Alignment.bottomRight),
        ),
        child: Icon(Icons.trending_up_rounded, color: Colors.white, size: tamanho * .62),
      ),
      SizedBox(width: tamanho * .25),
      Text.rich(
        TextSpan(children: [
          TextSpan(text: 'my', style: TextStyle(color: escuro ? corMarcaClara : corMarca, fontWeight: FontWeight.w500)),
          TextSpan(text: 'Control', style: TextStyle(color: escuro ? Colors.white : const Color(0xFF0F172A), fontWeight: FontWeight.w800)),
        ]),
        style: TextStyle(fontSize: tamanho * .55, letterSpacing: -.5),
      ),
    ]);
  }
}

/// "< Dezembro de 2026 >"
class SeletorMes extends StatelessWidget {
  const SeletorMes({super.key, required this.mes, required this.aoMudar});
  final String mes;
  final ValueChanged<String> aoMudar;

  @override
  Widget build(BuildContext context) {
    final noFuturo = mes.compareTo(mesAtual()) >= 0;
    return Row(mainAxisAlignment: MainAxisAlignment.center, children: [
      IconButton(tooltip: 'Mês anterior', icon: const Icon(Icons.chevron_left), onPressed: () => aoMudar(somaMes(mes, -1))),
      Text(mesLongo(mes), style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
      IconButton(tooltip: 'Próximo mês', icon: const Icon(Icons.chevron_right), onPressed: noFuturo ? null : () => aoMudar(somaMes(mes, 1))),
    ]);
  }
}

/// Cartão com rótulo pequeno e valor grande.
class Indicador extends StatelessWidget {
  const Indicador({super.key, required this.rotulo, required this.valor, this.detalhe, this.cor, this.icone});
  final String rotulo;
  final String valor;
  final String? detalhe;
  final Color? cor;
  final IconData? icone;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            if (icone != null) ...[Icon(icone, size: 16, color: Theme.of(context).colorScheme.outline), const SizedBox(width: 6)],
            Expanded(child: Text(rotulo, style: t.labelMedium?.copyWith(color: Theme.of(context).colorScheme.outline))),
          ]),
          const SizedBox(height: 6),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: Text(valor, style: t.titleLarge?.copyWith(fontWeight: FontWeight.w800, color: cor)),
          ),
          if (detalhe != null) ...[const SizedBox(height: 4), Text(detalhe!, style: t.bodySmall?.copyWith(color: Theme.of(context).colorScheme.outline))],
        ]),
      ),
    );
  }
}

class Secao extends StatelessWidget {
  const Secao(this.titulo, {super.key, this.acao});
  final String titulo;
  final Widget? acao;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(4, 22, 4, 8),
        child: Row(children: [
          Expanded(child: Text(titulo, style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700))),
          if (acao != null) acao!,
        ]),
      );
}

class Vazio extends StatelessWidget {
  const Vazio({super.key, required this.icone, required this.texto});
  final IconData icone;
  final String texto;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 36, horizontal: 24),
        child: Column(children: [
          Icon(icone, size: 44, color: Theme.of(context).colorScheme.outlineVariant),
          const SizedBox(height: 12),
          Text(texto, textAlign: TextAlign.center, style: TextStyle(color: Theme.of(context).colorScheme.outline)),
        ]),
      );
}

/// Tela de erro com botão para tentar de novo.
class FalhaCarregar extends StatelessWidget {
  const FalhaCarregar({super.key, required this.mensagem, required this.tentar});
  final String mensagem;
  final VoidCallback tentar;

  @override
  Widget build(BuildContext context) => ListView(children: [
        const SizedBox(height: 80),
        Vazio(icone: Icons.cloud_off_rounded, texto: mensagem),
        Center(child: OutlinedButton.icon(onPressed: tentar, icon: const Icon(Icons.refresh), label: const Text('Tentar de novo'))),
      ]);
}

/// Ícone de cada categoria de gasto.
IconData iconeCategoria(String c) {
  switch (c) {
    case 'Alimentação':
      return Icons.restaurant_rounded;
    case 'Mercado':
      return Icons.shopping_cart_rounded;
    case 'Transporte':
      return Icons.directions_car_rounded;
    case 'Moradia':
      return Icons.home_rounded;
    case 'Contas da casa':
      return Icons.receipt_long_rounded;
    case 'Saúde':
      return Icons.favorite_rounded;
    case 'Lazer':
      return Icons.celebration_rounded;
    case 'Compras':
      return Icons.shopping_bag_rounded;
    case 'Assinaturas':
      return Icons.autorenew_rounded;
    case 'Educação':
      return Icons.school_rounded;
    case 'Trabalho':
      return Icons.work_rounded;
    default:
      return Icons.sell_rounded;
  }
}

/// Campo de dinheiro com teclado numérico.
class CampoValor extends StatelessWidget {
  const CampoValor({super.key, required this.controle, this.rotulo = 'Valor', this.grande = false, this.autofocus = false, this.obrigatorio = true});
  final TextEditingController controle;
  final String rotulo;
  final bool grande;
  final bool autofocus;
  final bool obrigatorio;

  @override
  Widget build(BuildContext context) => TextFormField(
        controller: controle,
        autofocus: autofocus,
        keyboardType: const TextInputType.numberWithOptions(decimal: true),
        style: grande ? Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800) : null,
        decoration: InputDecoration(labelText: rotulo, prefixText: r'R$ '),
        validator: (v) => obrigatorio && lerValor(v ?? '') <= 0 ? 'Informe um valor maior que zero' : null,
      );
}

/// Seletor de data que mostra dd/mm/aaaa.
class CampoData extends StatelessWidget {
  const CampoData({super.key, required this.data, required this.aoMudar, this.rotulo = 'Data'});
  final String data;
  final ValueChanged<String> aoMudar;
  final String rotulo;

  @override
  Widget build(BuildContext context) => InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: () async {
          final atual = DateTime.tryParse(data) ?? DateTime.now();
          final d = await showDatePicker(context: context, initialDate: atual, firstDate: DateTime(2015), lastDate: DateTime(2035));
          if (d != null) aoMudar(isoDe(d));
        },
        child: InputDecorator(
          decoration: InputDecoration(labelText: rotulo, suffixIcon: const Icon(Icons.event_rounded)),
          child: Text(data == hojeIso() ? 'Hoje, ${dataBR(data)}' : dataBR(data)),
        ),
      );
}

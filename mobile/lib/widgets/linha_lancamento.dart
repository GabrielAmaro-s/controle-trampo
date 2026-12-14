import 'package:flutter/material.dart';

import '../formato.dart';
import 'comum.dart';

String nomeForma(String id) => const {'pix': 'Pix', 'debito': 'Débito', 'credito': 'Crédito', 'dinheiro': 'Dinheiro', 'boleto': 'Boleto', 'outro': 'Outro'}[id] ?? id;

/// Uma linha de gasto (com parcela, cartão e etiqueta "auto").
class LinhaLancamento extends StatelessWidget {
  const LinhaLancamento(this.l, {super.key});
  final Map<String, dynamic> l;

  @override
  Widget build(BuildContext context) {
    final cor = Theme.of(context).colorScheme;
    final parcelas = (l['parcelas'] as num?)?.toInt() ?? 1;
    final detalhes = <String>[
      dataCurta(l['data_ref']?.toString()),
      if (l['cartao'] != null) l['cartao'].toString() else nomeForma(l['forma_pagamento'].toString()),
      if (parcelas > 1) '${l['parcela']}/$parcelas',
    ];
    return ListTile(
      leading: CircleAvatar(
        backgroundColor: cor.primaryContainer,
        foregroundColor: cor.onPrimaryContainer,
        child: Icon(iconeCategoria(l['categoria'].toString()), size: 20),
      ),
      title: Row(children: [
        Flexible(child: Text(l['descricao'].toString(), maxLines: 1, overflow: TextOverflow.ellipsis)),
        if (l['automatico'] == true) ...[
          const SizedBox(width: 6),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 1),
            decoration: BoxDecoration(color: cor.secondaryContainer, borderRadius: BorderRadius.circular(99)),
            child: Text('auto', style: TextStyle(fontSize: 11, color: cor.onSecondaryContainer)),
          ),
        ],
      ]),
      subtitle: Text(detalhes.where((x) => x.isNotEmpty).join(' · ')),
      trailing: Text(moeda(l['valor'] as num), style: const TextStyle(fontWeight: FontWeight.w700)),
    );
  }
}

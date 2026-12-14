import 'package:flutter/material.dart';

import '../api.dart';
import '../formato.dart';
import '../tema.dart';
import '../widgets/comum.dart';
import '../widgets/linha_lancamento.dart';
import 'nova_entrada.dart';

/// Gastos e entradas do mês, com exclusão arrastando para o lado.
class Lancamentos extends StatefulWidget {
  const Lancamentos({super.key});

  @override
  State<Lancamentos> createState() => LancamentosState();
}

class LancamentosState extends State<Lancamentos> {
  String _mes = mesAtual();
  String _tipo = 'gastos';
  List<Map<String, dynamic>>? _gastos;
  List<Map<String, dynamic>>? _entradas;
  String? _erro;

  @override
  void initState() {
    super.initState();
    carregar();
  }

  Future<void> carregar() async {
    try {
      final r = await Future.wait([api.get('/gastos', query: {'mes': _mes}), api.get('/entradas', query: {'mes': _mes})]);
      if (!mounted) return;
      setState(() {
        _gastos = (r[0]['lancamentos'] as List).cast<Map<String, dynamic>>();
        _entradas = (r[1]['entradas'] as List).cast<Map<String, dynamic>>();
        _erro = null;
      });
    } on ApiErro catch (e) {
      if (mounted) setState(() => _erro = e.mensagem);
    }
  }

  Future<bool> _excluir(String caminho, String nome) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Excluir lançamento?'),
        content: Text('"$nome" vai sair do myControl. Se for compra parcelada, todas as parcelas saem juntas.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancelar')),
          FilledButton.tonal(onPressed: () => Navigator.pop(c, true), child: const Text('Excluir')),
        ],
      ),
    );
    if (ok != true) return false;
    try {
      await api.delete(caminho);
      if (mounted) avisar(context, 'Lançamento excluído.');
      return true;
    } on ApiErro catch (e) {
      if (mounted) avisar(context, e.mensagem, erro: true);
      return false;
    }
  }

  @override
  Widget build(BuildContext context) {
    final lista = _tipo == 'gastos' ? _gastos : _entradas;
    final total = (lista ?? const []).fold<double>(0, (a, l) => a + (l['valor'] as num).toDouble());
    return RefreshIndicator(
      onRefresh: carregar,
      child: _erro != null && lista == null
          ? FalhaCarregar(mensagem: _erro!, tentar: carregar)
          : ListView(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 100),
              children: [
                SeletorMes(mes: _mes, aoMudar: (m) => setState(() {
                  _mes = m;
                  _gastos = null;
                  _entradas = null;
                  carregar();
                })),
                SegmentedButton<String>(
                  segments: const [
                    ButtonSegment(value: 'gastos', label: Text('Gastos'), icon: Icon(Icons.arrow_upward_rounded)),
                    ButtonSegment(value: 'entradas', label: Text('Entradas'), icon: Icon(Icons.arrow_downward_rounded)),
                  ],
                  selected: {_tipo},
                  onSelectionChanged: (s) => setState(() => _tipo = s.first),
                ),
                if (lista == null)
                  const Padding(padding: EdgeInsets.all(60), child: Center(child: CircularProgressIndicator()))
                else ...[
                  Padding(
                    padding: const EdgeInsets.fromLTRB(4, 16, 4, 8),
                    child: Row(children: [
                      Expanded(child: Text('${lista.length} ${lista.length == 1 ? 'lançamento' : 'lançamentos'}', style: TextStyle(color: Theme.of(context).colorScheme.outline))),
                      Text(moeda(total), style: TextStyle(fontWeight: FontWeight.w800, color: _tipo == 'entradas' ? corPositivo : null)),
                    ]),
                  ),
                  if (_tipo == 'entradas')
                    Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: OutlinedButton.icon(
                        onPressed: () async {
                          final ok = await Navigator.of(context).push<bool>(MaterialPageRoute(builder: (_) => const NovaEntrada(), fullscreenDialog: true));
                          if (ok == true) carregar();
                        },
                        icon: const Icon(Icons.add_rounded),
                        label: const Text('Nova entrada'),
                      ),
                    ),
                  if (lista.isEmpty)
                    Card(
                      child: Vazio(
                        icone: _tipo == 'gastos' ? Icons.receipt_long_outlined : Icons.savings_outlined,
                        texto: _tipo == 'gastos' ? 'Nenhum gasto neste mês ainda.' : 'Nenhuma entrada neste mês ainda. Registre aqui seu salário, extras e o que mais entrar.',
                      ),
                    )
                  else
                    Card(
                      clipBehavior: Clip.antiAlias,
                      child: Column(
                        children: lista.map((l) {
                          final id = l['id'];
                          final linha = _tipo == 'gastos'
                              ? LinhaLancamento(l)
                              : ListTile(
                                  leading: const CircleAvatar(child: Icon(Icons.arrow_downward_rounded, size: 20)),
                                  title: Text(l['descricao'].toString()),
                                  subtitle: Text('${dataCurta(l['data'].toString())} · ${l['categoria']}'),
                                  trailing: Text(moeda(l['valor'] as num), style: const TextStyle(fontWeight: FontWeight.w700, color: corPositivo)),
                                );
                          return Dismissible(
                            key: ValueKey('$_tipo-$id-${l['parcela'] ?? ''}'),
                            direction: DismissDirection.endToStart,
                            background: Container(
                              color: corNegativo,
                              alignment: Alignment.centerRight,
                              padding: const EdgeInsets.only(right: 20),
                              child: const Icon(Icons.delete_outline_rounded, color: Colors.white),
                            ),
                            confirmDismiss: (_) => _excluir('/${_tipo == 'gastos' ? 'gastos' : 'entradas'}/$id', l['descricao'].toString()),
                            onDismissed: (_) {
                              // tira da lista na hora (com as outras parcelas da mesma compra) e confere com o servidor
                              setState(() => (_tipo == 'gastos' ? _gastos : _entradas)?.removeWhere((x) => x['id'] == id));
                              carregar();
                            },
                            child: linha,
                          );
                        }).toList(),
                      ),
                    ),
                  if (lista.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.all(12),
                      child: Text('Arraste um lançamento para a esquerda para excluir.', textAlign: TextAlign.center, style: TextStyle(fontSize: 12, color: Theme.of(context).colorScheme.outline)),
                    ),
                ],
              ],
            ),
    );
  }
}

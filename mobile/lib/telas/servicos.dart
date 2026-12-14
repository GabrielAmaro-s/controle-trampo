import 'dart:async';

import 'package:flutter/material.dart';

import '../api.dart';
import '../formato.dart';
import '../main.dart';
import '../tema.dart';
import '../widgets/comum.dart';

/// Serviços: resumo do mês, busca e marcar como pago.
class Servicos extends StatefulWidget {
  const Servicos({super.key});

  @override
  State<Servicos> createState() => ServicosState();
}

class ServicosState extends State<Servicos> {
  List<Map<String, dynamic>>? _lista;
  Map<String, dynamic>? _resumo;
  String? _erro;
  String _filtro = 'todos';
  String _busca = '';
  Timer? _espera;

  @override
  void initState() {
    super.initState();
    carregar();
  }

  @override
  void dispose() {
    _espera?.cancel();
    super.dispose();
  }

  Future<void> carregar() async {
    try {
      final d = await api.get('/servicos', query: {
        if (_busca.isNotEmpty) 'q': _busca,
        if (_filtro != 'todos') 'status': _filtro,
      });
      if (!mounted) return;
      setState(() {
        _lista = (d['servicos'] as List).cast<Map<String, dynamic>>();
        _resumo = d['resumo'] as Map<String, dynamic>;
        _erro = null;
      });
    } on ApiErro catch (e) {
      if (mounted) setState(() => _erro = e.mensagem);
    }
  }

  Future<void> _alternarPago(Map<String, dynamic> s) async {
    final pago = s['pago'] != true;
    setState(() => s['pago'] = pago);
    try {
      await api.patch('/servicos/${s['id']}', {'pago': pago});
      if (mounted) avisar(context, pago ? 'Marcado como pago.' : 'Marcado como a receber.');
      carregar();
    } on ApiErro catch (e) {
      if (!mounted) return;
      setState(() => s['pago'] = !pago);
      avisar(context, e.mensagem, erro: true);
    }
  }

  Future<void> _mudarEtapa(Map<String, dynamic> s) async {
    final escolhida = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      builder: (c) => SafeArea(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Padding(padding: const EdgeInsets.only(bottom: 8), child: Text('Etapa do serviço', style: Theme.of(c).textTheme.titleMedium)),
          ...sessao.etapas.map((e) => ListTile(
                leading: Icon(s['status'] == e['id'] ? Icons.radio_button_checked : Icons.radio_button_unchecked),
                title: Text(e['nome']!),
                onTap: () => Navigator.pop(c, e['id']),
              )),
        ]),
      ),
    );
    if (escolhida == null || escolhida == s['status']) return;
    try {
      await api.patch('/servicos/${s['id']}', {'status': escolhida});
      carregar();
    } on ApiErro catch (e) {
      if (mounted) avisar(context, e.mensagem, erro: true);
    }
  }

  String _nomeEtapa(String? id) => sessao.etapas.firstWhere((e) => e['id'] == id, orElse: () => {'nome': id ?? ''})['nome']!;

  @override
  Widget build(BuildContext context) {
    final r = _resumo;
    final lista = _lista;
    return RefreshIndicator(
      onRefresh: carregar,
      child: _erro != null && lista == null
          ? FalhaCarregar(mensagem: _erro!, tentar: carregar)
          : ListView(padding: const EdgeInsets.fromLTRB(16, 8, 16, 100), children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(4, 8, 4, 12),
                child: Text('Serviços', style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800)),
              ),
              if (r != null) ...[
                Row(children: [
                  Expanded(child: Indicador(rotulo: 'Faturado em ${mesesCurtos[int.parse(r['mes'].toString().substring(5, 7)) - 1]}', valor: moeda(r['total'] as num), detalhe: '${r['qtd']} serviços')),
                  const SizedBox(width: 10),
                  Expanded(child: Indicador(rotulo: 'Lucro no mês', valor: moeda(r['lucro'] as num), cor: corPositivo)),
                ]),
                const SizedBox(height: 10),
                Indicador(rotulo: 'A receber (todos os meses)', valor: moeda(r['a_receber'] as num), cor: (r['a_receber'] as num) > 0 ? corAviso : null, icone: Icons.schedule_rounded),
              ],
              const SizedBox(height: 16),
              TextField(
                decoration: const InputDecoration(prefixIcon: Icon(Icons.search_rounded), hintText: 'Buscar cliente, serviço ou equipamento'),
                onChanged: (v) {
                  _espera?.cancel();
                  _espera = Timer(const Duration(milliseconds: 400), () {
                    _busca = v.trim();
                    carregar();
                  });
                },
              ),
              const SizedBox(height: 10),
              Wrap(spacing: 8, children: [
                for (final f in const [['todos', 'Todos'], ['pendente', 'A receber'], ['pago', 'Pagos']])
                  ChoiceChip(
                    label: Text(f[1]),
                    selected: _filtro == f[0],
                    onSelected: (_) {
                      setState(() => _filtro = f[0]);
                      carregar();
                    },
                  ),
              ]),
              const SizedBox(height: 10),
              if (lista == null)
                const Padding(padding: EdgeInsets.all(60), child: Center(child: CircularProgressIndicator()))
              else if (lista.isEmpty)
                const Card(child: Vazio(icone: Icons.build_outlined, texto: 'Nenhum serviço por aqui ainda. Toque em "Novo serviço" para cadastrar o primeiro.'))
              else
                ...lista.map((s) => Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Card(
                        child: InkWell(
                          borderRadius: BorderRadius.circular(18),
                          onTap: () => _mudarEtapa(s),
                          child: Padding(
                            padding: const EdgeInsets.all(14),
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Row(children: [
                                Expanded(child: Text(s['cliente'].toString(), style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15.5))),
                                Text(moeda(s['total'] as num), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15.5)),
                              ]),
                              const SizedBox(height: 2),
                              Text(
                                [s['descricao'], s['equipamento']].where((x) => x != null && x.toString().isNotEmpty).join(' · '),
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                              ),
                              const SizedBox(height: 10),
                              Row(children: [
                                Text(dataBR(s['data'].toString()), style: TextStyle(color: Theme.of(context).colorScheme.outline, fontSize: 12.5)),
                                const SizedBox(width: 8),
                                Text('· ${_nomeEtapa(s['status']?.toString())}', style: TextStyle(color: Theme.of(context).colorScheme.outline, fontSize: 12.5)),
                                const Spacer(),
                                _EtiquetaPago(pago: s['pago'] == true, aoTocar: () => _alternarPago(s)),
                              ]),
                              Padding(
                                padding: const EdgeInsets.only(top: 6),
                                child: Text('Lucro ${moeda(s['lucro'] as num)}', style: TextStyle(color: (s['lucro'] as num) >= 0 ? corPositivo : corNegativo, fontWeight: FontWeight.w600, fontSize: 12.5)),
                              ),
                            ]),
                          ),
                        ),
                      ),
                    )),
            ]),
    );
  }
}

class _EtiquetaPago extends StatelessWidget {
  const _EtiquetaPago({required this.pago, required this.aoTocar});
  final bool pago;
  final VoidCallback aoTocar;

  @override
  Widget build(BuildContext context) {
    final cor = pago ? corPositivo : corAviso;
    return InkWell(
      borderRadius: BorderRadius.circular(99),
      onTap: aoTocar,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(color: cor.withAlpha(36), borderRadius: BorderRadius.circular(99), border: Border.all(color: cor.withAlpha(110))),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Container(width: 7, height: 7, decoration: BoxDecoration(color: cor, shape: BoxShape.circle)),
          const SizedBox(width: 6),
          Text(pago ? 'Pago' : 'A receber', style: TextStyle(color: cor, fontWeight: FontWeight.w700, fontSize: 12.5)),
        ]),
      ),
    );
  }
}

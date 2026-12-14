import 'package:flutter/material.dart';

import '../api.dart';
import '../formato.dart';
import '../main.dart';
import '../tema.dart';
import '../widgets/comum.dart';
import '../widgets/linha_lancamento.dart';
import 'nova_entrada.dart';

/// Resumo do mês: quanto gastou, quanto entrou, faturas e categorias.
class Painel extends StatefulWidget {
  const Painel({super.key});

  @override
  State<Painel> createState() => PainelState();
}

class PainelState extends State<Painel> {
  String _mes = mesAtual();
  Map<String, dynamic>? _dados;
  String? _erro;

  @override
  void initState() {
    super.initState();
    carregar();
  }

  Future<void> carregar() async {
    try {
      final d = await api.get('/painel', query: {'mes': _mes});
      if (!mounted) return;
      setState(() {
        _dados = d;
        _erro = null;
      });
    } on ApiErro catch (e) {
      if (mounted) setState(() => _erro = e.mensagem);
    }
  }

  void _mudarMes(String m) {
    setState(() {
      _mes = m;
      _dados = null;
    });
    carregar();
  }

  Future<void> _novaEntrada() async {
    final ok = await Navigator.of(context).push<bool>(MaterialPageRoute(builder: (_) => const NovaEntrada(), fullscreenDialog: true));
    if (ok == true) carregar();
  }

  @override
  Widget build(BuildContext context) {
    final d = _dados;
    return RefreshIndicator(
      onRefresh: carregar,
      child: _erro != null && d == null
          ? FalhaCarregar(mensagem: _erro!, tentar: carregar)
          : ListView(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 100),
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(4, 8, 4, 0),
                  child: Text(
                    sessao.primeiroNome.isEmpty ? 'Olá!' : 'Olá, ${sessao.primeiroNome}!',
                    style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800),
                  ),
                ),
                SeletorMes(mes: _mes, aoMudar: _mudarMes),
                if (d == null) const Padding(padding: EdgeInsets.all(60), child: Center(child: CircularProgressIndicator())) else ..._conteudo(d),
              ],
            ),
    );
  }

  List<Widget> _conteudo(Map<String, dynamic> d) {
    final gasto = (d['gasto'] as num).toDouble();
    final anterior = (d['gastoAnterior'] as num).toDouble();
    final entradas = (d['entradas'] as num).toDouble();
    final saldo = (d['saldo'] as num).toDouble();
    final variacao = anterior > 0 ? (gasto - anterior) / anterior * 100 : null;
    final cartoes = (d['cartoes'] as List).cast<Map<String, dynamic>>();
    final categorias = (d['porCategoria'] as List).cast<Map<String, dynamic>>();
    final ultimos = (d['ultimos'] as List).cast<Map<String, dynamic>>();
    final reserva = d['reserva'] as Map<String, dynamic>;
    return [
      Row(children: [
        Expanded(
          child: Indicador(
            rotulo: 'Gastei',
            valor: moeda(gasto),
            icone: Icons.arrow_upward_rounded,
            detalhe: variacao == null ? null : '${variacao >= 0 ? '+' : ''}${variacao.toStringAsFixed(0)}% que o mês passado',
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: GestureDetector(
            onTap: _novaEntrada,
            child: Indicador(rotulo: 'Entrou', valor: moeda(entradas), icone: Icons.arrow_downward_rounded, detalhe: entradas == 0 ? 'Toque para lançar' : null),
          ),
        ),
      ]),
      const SizedBox(height: 10),
      Row(children: [
        Expanded(child: Indicador(rotulo: 'Sobrou no mês', valor: moeda(saldo), cor: saldo >= 0 ? corPositivo : corNegativo, icone: Icons.savings_outlined)),
        const SizedBox(width: 10),
        Expanded(
          child: Indicador(
            rotulo: 'Reserva',
            valor: reserva['existe'] == true ? moeda(reserva['saldo'] as num) : '—',
            icone: Icons.shield_outlined,
            detalhe: reserva['existe'] == true ? 'Rendeu ${moeda(reserva['rendeuMes'] as num)} no mês' : 'Configure no site',
          ),
        ),
      ]),
      if (cartoes.isNotEmpty) ...[
        const Secao('Faturas'),
        ...cartoes.map((c) => Padding(padding: const EdgeInsets.only(bottom: 8), child: _CartaoFatura(c))),
      ],
      if (categorias.isNotEmpty) ...[
        const Secao('Para onde foi o dinheiro'),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(children: categorias.take(6).map((c) => _BarraCategoria(c, gasto)).toList()),
          ),
        ),
      ],
      const Secao('Últimos lançamentos'),
      if (ultimos.isEmpty)
        const Card(child: Vazio(icone: Icons.receipt_long_outlined, texto: 'Nenhum gasto neste mês ainda. Quando você lançar o primeiro, ele aparece aqui.'))
      else
        Card(child: Column(children: ultimos.map((l) => LinhaLancamento(l)).toList())),
    ];
  }
}

class _CartaoFatura extends StatelessWidget {
  const _CartaoFatura(this.c);
  final Map<String, dynamic> c;

  @override
  Widget build(BuildContext context) {
    final limite = (c['limite'] as num?)?.toDouble();
    final emAberto = (c['emAberto'] as num).toDouble();
    final uso = limite != null && limite > 0 ? (emAberto / limite).clamp(0.0, 1.0) : null;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            const Icon(Icons.credit_card_rounded, size: 20),
            const SizedBox(width: 8),
            Expanded(child: Text(c['nome'].toString(), style: const TextStyle(fontWeight: FontWeight.w700))),
            Text(moeda(c['fatura'] as num), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
          ]),
          const SizedBox(height: 4),
          Text(
            'Fatura de ${mesesCurtos[int.parse(c['competencia'].toString().substring(5, 7)) - 1]} · fecha ${dataCurta(c['fechamento'].toString())} · vence ${dataCurta(c['vencimento'].toString())}',
            style: TextStyle(color: Theme.of(context).colorScheme.outline, fontSize: 12.5),
          ),
          if (uso != null) ...[
            const SizedBox(height: 10),
            ClipRRect(
              borderRadius: BorderRadius.circular(99),
              child: LinearProgressIndicator(value: uso, minHeight: 6, color: uso > .8 ? corAviso : null),
            ),
            const SizedBox(height: 4),
            Text('Disponível ${moeda((limite! - emAberto).clamp(0, double.infinity))} de ${moeda(limite)}', style: TextStyle(color: Theme.of(context).colorScheme.outline, fontSize: 12)),
          ],
        ]),
      ),
    );
  }
}

class _BarraCategoria extends StatelessWidget {
  const _BarraCategoria(this.c, this.total);
  final Map<String, dynamic> c;
  final double total;

  @override
  Widget build(BuildContext context) {
    final v = (c['total'] as num).toDouble();
    final p = total > 0 ? v / total : 0.0;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(children: [
        Icon(iconeCategoria(c['categoria'].toString()), size: 18, color: Theme.of(context).colorScheme.primary),
        const SizedBox(width: 10),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Expanded(child: Text(c['categoria'].toString())),
              Text(moeda(v), style: const TextStyle(fontWeight: FontWeight.w600)),
            ]),
            const SizedBox(height: 4),
            ClipRRect(borderRadius: BorderRadius.circular(99), child: LinearProgressIndicator(value: p, minHeight: 5)),
          ]),
        ),
      ]),
    );
  }
}

import 'package:flutter/material.dart';

import '../main.dart';
import 'ajustes.dart';
import 'lancamentos.dart';
import 'novo_gasto.dart';
import 'novo_servico.dart';
import 'painel.dart';
import 'servicos.dart';

/// Abas do app conforme o que a pessoa usa (pessoal, trabalho ou os dois).
class Inicio extends StatefulWidget {
  const Inicio({super.key});

  @override
  State<Inicio> createState() => _InicioState();
}

class _Aba {
  _Aba(this.nome, this.icone, this.iconeAtivo, this.tela);
  final String nome;
  final IconData icone;
  final IconData iconeAtivo;
  final Widget tela;
}

class _InicioState extends State<Inicio> {
  int _atual = 0;
  final _painel = GlobalKey<PainelState>();
  final _lancamentos = GlobalKey<LancamentosState>();
  final _servicos = GlobalKey<ServicosState>();

  List<_Aba> get _abas => [
        if (sessao.usaPessoal) _Aba('Painel', Icons.space_dashboard_outlined, Icons.space_dashboard_rounded, Painel(key: _painel)),
        if (sessao.usaPessoal) _Aba('Lançamentos', Icons.receipt_long_outlined, Icons.receipt_long_rounded, Lancamentos(key: _lancamentos)),
        if (sessao.usaProfissional) _Aba('Serviços', Icons.build_outlined, Icons.build_rounded, Servicos(key: _servicos)),
        _Aba('Ajustes', Icons.settings_outlined, Icons.settings_rounded, const Ajustes()),
      ];

  void _recarregarTudo() {
    _painel.currentState?.carregar();
    _lancamentos.currentState?.carregar();
    _servicos.currentState?.carregar();
  }

  Future<void> _novo() async {
    final aba = _abas[_atual].nome;
    final tela = aba == 'Serviços' ? const NovoServico() : const NovoGasto();
    final salvou = await Navigator.of(context).push<bool>(MaterialPageRoute(builder: (_) => tela, fullscreenDialog: true));
    if (salvou == true) _recarregarTudo();
  }

  @override
  Widget build(BuildContext context) {
    final abas = _abas;
    if (_atual >= abas.length) _atual = 0;
    final aba = abas[_atual];
    final mostraBotao = aba.nome != 'Ajustes';
    return Scaffold(
      body: SafeArea(bottom: false, child: IndexedStack(index: _atual, children: abas.map((a) => a.tela).toList())),
      floatingActionButton: mostraBotao
          ? FloatingActionButton.extended(
              onPressed: _novo,
              icon: const Icon(Icons.add_rounded),
              label: Text(aba.nome == 'Serviços' ? 'Novo serviço' : 'Novo gasto'),
            )
          : null,
      bottomNavigationBar: NavigationBar(
        selectedIndex: _atual,
        onDestinationSelected: (i) => setState(() => _atual = i),
        destinations: abas.map((a) => NavigationDestination(icon: Icon(a.icone), selectedIcon: Icon(a.iconeAtivo), label: a.nome)).toList(),
      ),
    );
  }
}

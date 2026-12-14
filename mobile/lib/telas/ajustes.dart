import 'package:flutter/material.dart';

import '../api.dart';
import '../formato.dart';
import '../main.dart';
import '../nativo.dart';
import '../widgets/comum.dart';

/// Conta, cartões e a captura automática das compras (Android).
class Ajustes extends StatefulWidget {
  const Ajustes({super.key});

  @override
  State<Ajustes> createState() => _AjustesState();
}

class _AjustesState extends State<Ajustes> with WidgetsBindingObserver {
  bool _acesso = false;
  bool _ligada = false;
  List<String> _historico = const [];
  List<String> _bancos = const [];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _lerCaptura();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  // ao voltar das configurações do Android, confere se a permissão foi dada
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _lerCaptura();
  }

  Future<void> _lerCaptura() async {
    if (!Nativo.disponivel) return;
    final r = await Future.wait([Nativo.temAcessoNotificacoes(), Nativo.capturaLigada()]);
    final h = await Nativo.historico();
    final b = await Nativo.bancos();
    if (!mounted) return;
    setState(() {
      _acesso = r[0];
      _ligada = r[1];
      _historico = h;
      _bancos = b;
    });
  }

  Future<void> _alternarCaptura(bool ligar) async {
    if (ligar && !_acesso) {
      final ok = await showDialog<bool>(
        context: context,
        builder: (c) => AlertDialog(
          title: const Text('Permitir leitura das notificações'),
          content: const Text(
            'Na próxima tela, ative o myControl. Assim, quando o app do seu banco avisar de uma compra ou de um Pix, o myControl lança sozinho.\n\n'
            'Ele só lê as notificações dos apps de banco da lista e envia apenas esse texto para a sua conta.',
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Agora não')),
            FilledButton(onPressed: () => Navigator.pop(c, true), child: const Text('Abrir configurações')),
          ],
        ),
      );
      if (ok != true) return;
      await Nativo.ligarCaptura(true);
      await Nativo.pedirPermissaoAvisos();
      await Nativo.abrirAcessoNotificacoes();
      return;
    }
    await Nativo.ligarCaptura(ligar);
    if (ligar) await Nativo.pedirPermissaoAvisos();
    _lerCaptura();
  }

  Future<void> _novoCartao() async {
    final nome = TextEditingController();
    final fecha = TextEditingController();
    final vence = TextEditingController();
    final limite = TextEditingController();
    final form = GlobalKey<FormState>();
    final salvou = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (c) => Padding(
        padding: EdgeInsets.fromLTRB(16, 0, 16, MediaQuery.of(c).viewInsets.bottom + 16),
        child: Form(
          key: form,
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text('Novo cartão de crédito', style: Theme.of(c).textTheme.titleLarge),
            const SizedBox(height: 16),
            TextFormField(
              controller: nome,
              autofocus: true,
              decoration: const InputDecoration(labelText: 'Nome', hintText: 'Use o mesmo nome do app do banco, ex.: Nubank'),
              validator: (v) => (v ?? '').trim().isEmpty ? 'Dê um nome ao cartão' : null,
            ),
            const SizedBox(height: 12),
            Row(children: [
              Expanded(child: _campoDia(fecha, 'Dia que fecha')),
              const SizedBox(width: 10),
              Expanded(child: _campoDia(vence, 'Dia que vence')),
            ]),
            const SizedBox(height: 12),
            CampoValor(controle: limite, rotulo: 'Limite (opcional)', obrigatorio: false),
            const SizedBox(height: 16),
            FilledButton(
              onPressed: () async {
                if (!form.currentState!.validate()) return;
                try {
                  await api.post('/cartoes', {
                    'nome': nome.text.trim(),
                    'dia_fechamento': int.parse(fecha.text),
                    'dia_vencimento': int.parse(vence.text),
                    if (limite.text.trim().isNotEmpty) 'limite': lerValor(limite.text),
                  });
                  if (c.mounted) Navigator.pop(c, true);
                } on ApiErro catch (e) {
                  if (c.mounted) avisar(c, e.mensagem, erro: true);
                }
              },
              child: const Text('Salvar cartão'),
            ),
          ]),
        ),
      ),
    );
    if (salvou == true) {
      await sessao.atualizar();
      if (mounted) avisar(context, 'Cartão salvo!');
    }
  }

  Widget _campoDia(TextEditingController c, String rotulo) => TextFormField(
        controller: c,
        keyboardType: TextInputType.number,
        decoration: InputDecoration(labelText: rotulo),
        validator: (v) {
          final n = int.tryParse(v ?? '');
          return n == null || n < 1 || n > 31 ? 'De 1 a 31' : null;
        },
      );

  @override
  Widget build(BuildContext context) {
    final u = sessao.usuario ?? const {};
    final cor = Theme.of(context).colorScheme;
    return ListenableBuilder(
      listenable: sessao,
      builder: (context, _) => ListView(padding: const EdgeInsets.fromLTRB(16, 8, 16, 40), children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 8, 4, 12),
          child: Text('Ajustes', style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800)),
        ),
        Card(
          child: ListTile(
            leading: CircleAvatar(child: Text((sessao.primeiroNome.isEmpty ? (u['email'] ?? '?').toString() : sessao.primeiroNome).substring(0, 1).toUpperCase())),
            title: Text(sessao.primeiroNome.isEmpty ? 'Minha conta' : (u['nome'] ?? '').toString()),
            subtitle: Text((u['email'] ?? '').toString()),
          ),
        ),
        if (Nativo.disponivel && sessao.usaPessoal) ...[
          const Secao('Lançar compras sozinho'),
          Card(
            child: Column(children: [
              SwitchListTile(
                secondary: const Icon(Icons.bolt_rounded),
                title: const Text('Ler notificações dos bancos'),
                subtitle: Text(!_ligada
                    ? 'Desligado'
                    : _acesso
                        ? 'Ligado. As compras entram sozinhas.'
                        : 'Falta permitir o acesso às notificações'),
                value: _ligada && _acesso,
                onChanged: _alternarCaptura,
              ),
              if (_ligada && !_acesso)
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                  child: FilledButton.tonalIcon(
                    onPressed: Nativo.abrirAcessoNotificacoes,
                    icon: const Icon(Icons.open_in_new_rounded),
                    label: const Text('Permitir acesso às notificações'),
                  ),
                ),
              if (_ligada && _acesso)
                ListTile(
                  leading: const Icon(Icons.wifi_tethering_rounded),
                  title: const Text('Testar conexão'),
                  subtitle: const Text('Envia um teste para conferir se está tudo certo'),
                  onTap: () async {
                    await Nativo.testar();
                    await Future<void>.delayed(const Duration(seconds: 3));
                    _lerCaptura();
                  },
                ),
              ExpansionTile(
                leading: const Icon(Icons.account_balance_rounded),
                title: const Text('Bancos atendidos'),
                childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                expandedCrossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(_bancos.join(', '), style: TextStyle(color: cor.outline)),
                  const SizedBox(height: 8),
                  Text(
                    'Compras no cartão e Pix enviado viram gasto. Pix recebido vira entrada. Fatura, estorno e compra negada são ignorados. '
                    'Para o cartão de crédito ser reconhecido, use no myControl o mesmo nome do banco (ex.: Nubank).',
                    style: TextStyle(color: cor.outline, fontSize: 12.5),
                  ),
                ],
              ),
              if (_historico.isNotEmpty)
                ExpansionTile(
                  leading: const Icon(Icons.history_rounded),
                  title: const Text('Últimas leituras'),
                  childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                  expandedCrossAxisAlignment: CrossAxisAlignment.start,
                  children: _historico.map((h) => Padding(padding: const EdgeInsets.symmetric(vertical: 4), child: Text(h, style: const TextStyle(fontSize: 13)))).toList(),
                ),
            ]),
          ),
        ],
        const Secao('Cartões de crédito'),
        Card(
          child: Column(children: [
            ...sessao.cartoes.map((c) => ListTile(leading: const Icon(Icons.credit_card_rounded), title: Text(c.nome))),
            ListTile(leading: const Icon(Icons.add_card_rounded), title: const Text('Adicionar cartão'), onTap: _novoCartao),
          ]),
        ),
        const Secao('Mais'),
        Card(
          child: Column(children: [
            const ListTile(
              leading: Icon(Icons.language_rounded),
              title: Text('Site do myControl'),
              subtitle: Text('Reserva, limites, contas fixas, orçamentos e recibos continuam no site: $servidor'),
            ),
            ListTile(
              leading: Icon(Icons.logout_rounded, color: cor.error),
              title: Text('Sair', style: TextStyle(color: cor.error)),
              onTap: () async {
                final ok = await showDialog<bool>(
                  context: context,
                  builder: (c) => AlertDialog(
                    title: const Text('Sair da conta?'),
                    content: const Text('A leitura das notificações para até você entrar de novo.'),
                    actions: [
                      TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancelar')),
                      FilledButton(onPressed: () => Navigator.pop(c, true), child: const Text('Sair')),
                    ],
                  ),
                );
                if (ok == true) await sessao.sair();
              },
            ),
          ]),
        ),
        const SizedBox(height: 16),
        Center(child: Text('myControl 0.1.0', style: TextStyle(color: cor.outline, fontSize: 12))),
      ]),
    );
  }
}

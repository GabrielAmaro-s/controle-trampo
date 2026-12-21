import 'package:flutter/material.dart';

import '../api.dart';
import '../formato.dart';
import '../main.dart';
import '../tema.dart';
import '../widgets/comum.dart';

/// Cadastrar um serviço (cliente, valores e se já foi pago).
class NovoServico extends StatefulWidget {
  const NovoServico({super.key});

  @override
  State<NovoServico> createState() => _NovoServicoState();
}

class _NovoServicoState extends State<NovoServico> {
  final _form = GlobalKey<FormState>();
  final _cliente = TextEditingController();
  final _telefone = TextEditingController();
  final _cpf = TextEditingController();
  final _equipamento = TextEditingController();
  final _descricao = TextEditingController();
  final _valorServico = TextEditingController();
  final _peca = TextEditingController();
  final _custoPeca = TextEditingController();
  final _valorPeca = TextEditingController();
  bool _pago = false;
  String _status = 'entregue';
  String _data = hojeIso();
  bool _salvando = false;

  @override
  void dispose() {
    for (final c in [_cliente, _telefone, _cpf, _equipamento, _descricao, _valorServico, _peca, _custoPeca, _valorPeca]) {
      c.dispose();
    }
    super.dispose();
  }

  double get _total => lerValor(_valorServico.text) + (_valorPeca.text.trim().isEmpty ? lerValor(_custoPeca.text) : lerValor(_valorPeca.text));
  double get _lucro => _total - lerValor(_custoPeca.text);

  Future<void> _salvar() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _salvando = true);
    try {
      await api.post('/servicos', {
        'cliente': _cliente.text.trim(),
        'telefone': _telefone.text.trim(),
        'cpf': _cpf.text.trim(),
        'equipamento': _equipamento.text.trim(),
        'descricao': _descricao.text.trim(),
        'valor_servico': lerValor(_valorServico.text),
        'peca': _peca.text.trim(),
        'custo_peca': lerValor(_custoPeca.text),
        if (_valorPeca.text.trim().isNotEmpty) 'valor_peca': lerValor(_valorPeca.text),
        'pago': _pago,
        'status': _status,
        'data': _data,
      });
      if (mounted) Navigator.of(context).pop(true);
    } on ApiErro catch (e) {
      if (mounted) {
        avisar(context, e.mensagem, erro: true);
        setState(() => _salvando = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Novo serviço')),
      body: Form(
        key: _form,
        onChanged: () => setState(() {}),
        child: ListView(padding: const EdgeInsets.all(16), children: [
          TextFormField(
            controller: _cliente,
            textCapitalization: TextCapitalization.words,
            decoration: const InputDecoration(labelText: 'Cliente'),
            validator: (v) => (v ?? '').trim().isEmpty ? 'Informe o cliente' : null,
          ),
          const SizedBox(height: 12),
          TextFormField(controller: _telefone, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'WhatsApp do cliente (opcional)')),
          const SizedBox(height: 12),
          TextFormField(controller: _cpf, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'CPF do cliente (opcional)', hintText: '000.000.000-00')),
          const SizedBox(height: 12),
          TextFormField(controller: _equipamento, decoration: const InputDecoration(labelText: 'Equipamento (opcional)', hintText: 'Ex.: Notebook Dell, impressora Epson')),
          const SizedBox(height: 12),
          TextFormField(
            controller: _descricao,
            textCapitalization: TextCapitalization.sentences,
            maxLines: 2,
            decoration: const InputDecoration(labelText: 'Serviço feito'),
            validator: (v) => (v ?? '').trim().isEmpty ? 'Descreva o serviço' : null,
          ),
          const SizedBox(height: 12),
          CampoValor(controle: _valorServico, rotulo: 'Valor da mão de obra', obrigatorio: false),
          const Secao('Peça (se usou)'),
          TextFormField(controller: _peca, decoration: const InputDecoration(labelText: 'Peça')),
          const SizedBox(height: 12),
          Row(children: [
            Expanded(child: CampoValor(controle: _custoPeca, rotulo: 'Quanto pagou', obrigatorio: false)),
            const SizedBox(width: 10),
            Expanded(child: CampoValor(controle: _valorPeca, rotulo: 'Cobrou do cliente', obrigatorio: false)),
          ]),
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Row(children: [
                Expanded(child: Text('Total ${moeda(_total)}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16))),
                Text('Lucro ${moeda(_lucro)}', style: TextStyle(fontWeight: FontWeight.w700, color: _lucro >= 0 ? corPositivo : corNegativo)),
              ]),
            ),
          ),
          const SizedBox(height: 8),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: const Text('Já foi pago'),
            value: _pago,
            onChanged: (v) => setState(() => _pago = v),
          ),
          DropdownButtonFormField<String>(
            initialValue: sessao.etapas.any((e) => e['id'] == _status) ? _status : null,
            decoration: const InputDecoration(labelText: 'Etapa'),
            items: sessao.etapas.map((e) => DropdownMenuItem(value: e['id'], child: Text(e['nome']!))).toList(),
            onChanged: (v) => setState(() => _status = v ?? 'entregue'),
          ),
          const SizedBox(height: 12),
          CampoData(data: _data, aoMudar: (d) => setState(() => _data = d)),
          const SizedBox(height: 24),
          FilledButton(
            onPressed: _salvando ? null : _salvar,
            child: _salvando ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.4)) : const Text('Salvar serviço'),
          ),
        ]),
      ),
    );
  }
}

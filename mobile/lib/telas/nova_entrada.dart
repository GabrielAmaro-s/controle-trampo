import 'package:flutter/material.dart';

import '../api.dart';
import '../formato.dart';
import '../main.dart';
import '../widgets/comum.dart';

/// Registrar dinheiro que entrou (salário, extra, Pix recebido...).
class NovaEntrada extends StatefulWidget {
  const NovaEntrada({super.key});

  @override
  State<NovaEntrada> createState() => _NovaEntradaState();
}

class _NovaEntradaState extends State<NovaEntrada> {
  final _form = GlobalKey<FormState>();
  final _valor = TextEditingController();
  final _descricao = TextEditingController();
  String _categoria = 'Salário';
  String _data = hojeIso();
  bool _salvando = false;

  @override
  void dispose() {
    _valor.dispose();
    _descricao.dispose();
    super.dispose();
  }

  Future<void> _salvar() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _salvando = true);
    try {
      await api.post('/entradas', {'valor': lerValor(_valor.text), 'descricao': _descricao.text.trim(), 'categoria': _categoria, 'data': _data});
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
      appBar: AppBar(title: const Text('Nova entrada')),
      body: Form(
        key: _form,
        child: ListView(padding: const EdgeInsets.all(16), children: [
          CampoValor(controle: _valor, grande: true, autofocus: true),
          const SizedBox(height: 12),
          TextFormField(
            controller: _descricao,
            textCapitalization: TextCapitalization.sentences,
            decoration: const InputDecoration(labelText: 'De onde veio?', hintText: 'Ex.: Salário, venda, freela'),
            validator: (v) => (v ?? '').trim().isEmpty ? 'Descreva a entrada' : null,
          ),
          const Secao('Categoria'),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: sessao.categoriasEntrada
                .map((c) => ChoiceChip(label: Text(c), selected: _categoria == c, onSelected: (_) => setState(() => _categoria = c)))
                .toList(),
          ),
          const SizedBox(height: 20),
          CampoData(data: _data, aoMudar: (d) => setState(() => _data = d)),
          const SizedBox(height: 24),
          FilledButton(
            onPressed: _salvando ? null : _salvar,
            child: _salvando ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.4)) : const Text('Salvar entrada'),
          ),
        ]),
      ),
    );
  }
}

import 'package:flutter/material.dart';

import '../api.dart';
import '../formato.dart';
import '../main.dart';
import '../widgets/comum.dart';

/// Lançar um gasto pessoal (Pix, débito, crédito parcelado...).
class NovoGasto extends StatefulWidget {
  const NovoGasto({super.key});

  @override
  State<NovoGasto> createState() => _NovoGastoState();
}

class _NovoGastoState extends State<NovoGasto> {
  final _form = GlobalKey<FormState>();
  final _valor = TextEditingController();
  final _descricao = TextEditingController();
  String _forma = 'pix';
  int? _cartao;
  int _parcelas = 1;
  String _categoria = 'Outros';
  String _data = hojeIso();
  bool _salvando = false;

  @override
  void initState() {
    super.initState();
    if (sessao.cartoes.length == 1) _cartao = sessao.cartoes.first.id;
  }

  @override
  void dispose() {
    _valor.dispose();
    _descricao.dispose();
    super.dispose();
  }

  Future<void> _salvar({bool outro = false}) async {
    if (!_form.currentState!.validate()) return;
    if (_forma == 'credito' && _cartao == null) {
      avisar(context, 'Escolha o cartão de crédito.', erro: true);
      return;
    }
    setState(() => _salvando = true);
    try {
      await api.post('/gastos', {
        'valor': lerValor(_valor.text),
        'descricao': _descricao.text.trim(),
        'forma_pagamento': _forma,
        'categoria': _categoria,
        'data': _data,
        if (_forma == 'credito') 'cartao_id': _cartao,
        if (_forma == 'credito') 'parcelas': _parcelas,
      });
      if (!mounted) return;
      if (outro) {
        avisar(context, 'Gasto salvo! Pode lançar o próximo.');
        _valor.clear();
        _descricao.clear();
        setState(() => _salvando = false);
      } else {
        Navigator.of(context).pop(true);
      }
    } on ApiErro catch (e) {
      if (mounted) {
        avisar(context, e.mensagem, erro: true);
        setState(() => _salvando = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final valor = lerValor(_valor.text);
    return Scaffold(
      appBar: AppBar(title: const Text('Novo gasto')),
      body: Form(
        key: _form,
        child: ListView(padding: const EdgeInsets.all(16), children: [
          CampoValor(controle: _valor, grande: true, autofocus: true),
          const SizedBox(height: 12),
          TextFormField(
            controller: _descricao,
            textCapitalization: TextCapitalization.sentences,
            decoration: const InputDecoration(labelText: 'O que foi?', hintText: 'Ex.: Mercado, Uber, farmácia'),
            validator: (v) => (v ?? '').trim().isEmpty ? 'Descreva o gasto' : null,
          ),
          const Secao('Como pagou'),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: sessao.formas
                .map((f) => ChoiceChip(label: Text(f.nome), selected: _forma == f.id, onSelected: (_) => setState(() => _forma = f.id)))
                .toList(),
          ),
          if (_forma == 'credito') ...[
            const Secao('Cartão'),
            if (sessao.cartoes.isEmpty)
              Text('Nenhum cartão cadastrado. Cadastre um em Ajustes para as compras irem somando na fatura.', style: TextStyle(color: Theme.of(context).colorScheme.outline))
            else
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: sessao.cartoes
                    .map((c) => ChoiceChip(
                          avatar: const Icon(Icons.credit_card_rounded, size: 18),
                          label: Text(c.nome),
                          selected: _cartao == c.id,
                          onSelected: (_) => setState(() => _cartao = c.id),
                        ))
                    .toList(),
              ),
            const SizedBox(height: 12),
            DropdownButtonFormField<int>(
              initialValue: _parcelas,
              decoration: const InputDecoration(labelText: 'Parcelas'),
              items: List.generate(24, (i) => i + 1)
                  .map((n) => DropdownMenuItem(value: n, child: Text(n == 1 ? 'À vista (1x)' : '${n}x${valor > 0 ? ' de ${moeda(valor / n)}' : ''}')))
                  .toList(),
              onChanged: (n) => setState(() => _parcelas = n ?? 1),
            ),
          ],
          const Secao('Categoria'),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: sessao.categorias
                .map((c) => ChoiceChip(
                      avatar: Icon(iconeCategoria(c), size: 18),
                      label: Text(c),
                      selected: _categoria == c,
                      onSelected: (_) => setState(() => _categoria = c),
                    ))
                .toList(),
          ),
          const SizedBox(height: 20),
          CampoData(data: _data, aoMudar: (d) => setState(() => _data = d)),
          const SizedBox(height: 24),
          FilledButton(
            onPressed: _salvando ? null : () => _salvar(),
            child: _salvando ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.4)) : const Text('Salvar gasto'),
          ),
          const SizedBox(height: 8),
          TextButton(onPressed: _salvando ? null : () => _salvar(outro: true), child: const Text('Salvar e lançar outro')),
        ]),
      ),
    );
  }
}

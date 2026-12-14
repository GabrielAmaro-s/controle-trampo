import 'package:flutter/material.dart';

import '../api.dart';
import '../main.dart';
import '../widgets/comum.dart';

/// Entrar ou criar conta.
class Entrar extends StatefulWidget {
  const Entrar({super.key});

  @override
  State<Entrar> createState() => _EntrarState();
}

class _EntrarState extends State<Entrar> {
  final _form = GlobalKey<FormState>();
  final _nome = TextEditingController();
  final _email = TextEditingController();
  final _senha = TextEditingController();
  bool _criando = false;
  bool _enviando = false;
  bool _verSenha = false;
  String _modulos = 'pessoal';

  @override
  void dispose() {
    _nome.dispose();
    _email.dispose();
    _senha.dispose();
    super.dispose();
  }

  Future<void> _enviar() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _enviando = true);
    try {
      if (_criando) {
        await sessao.cadastrar(nome: _nome.text.trim(), email: _email.text.trim(), senha: _senha.text, modulos: _modulos);
      } else {
        await sessao.entrar(_email.text.trim(), _senha.text);
      }
    } on ApiErro catch (e) {
      if (mounted) avisar(context, e.mensagem, erro: true);
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Form(
                key: _form,
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  const Center(child: Marca(tamanho: 52)),
                  const SizedBox(height: 32),
                  Text(_criando ? 'Crie sua conta' : 'Que bom ver você', textAlign: TextAlign.center, style: t.headlineSmall?.copyWith(fontWeight: FontWeight.w800)),
                  const SizedBox(height: 8),
                  Text(
                    _criando ? 'Leva menos de um minuto. Depois é só começar a organizar tudo.' : 'Entre com seu e-mail e senha para continuar.',
                    textAlign: TextAlign.center,
                    style: t.bodyMedium?.copyWith(color: Theme.of(context).colorScheme.outline),
                  ),
                  const SizedBox(height: 28),
                  if (_criando) ...[
                    Text('O que você quer organizar?', style: t.labelLarge),
                    const SizedBox(height: 8),
                    SegmentedButton<String>(
                      segments: const [
                        ButtonSegment(value: 'pessoal', label: Text('Pessoal'), icon: Icon(Icons.wallet_rounded)),
                        ButtonSegment(value: 'profissional', label: Text('Trabalho'), icon: Icon(Icons.build_rounded)),
                        ButtonSegment(value: 'ambos', label: Text('Os dois')),
                      ],
                      selected: {_modulos},
                      onSelectionChanged: (s) => setState(() => _modulos = s.first),
                    ),
                    const SizedBox(height: 16),
                    TextFormField(controller: _nome, textCapitalization: TextCapitalization.words, decoration: const InputDecoration(labelText: 'Seu nome (opcional)')),
                    const SizedBox(height: 12),
                  ],
                  TextFormField(
                    controller: _email,
                    keyboardType: TextInputType.emailAddress,
                    autofillHints: const [AutofillHints.email],
                    decoration: const InputDecoration(labelText: 'E-mail'),
                    validator: (v) => (v ?? '').contains('@') ? null : 'Informe seu e-mail',
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _senha,
                    obscureText: !_verSenha,
                    autofillHints: [_criando ? AutofillHints.newPassword : AutofillHints.password],
                    decoration: InputDecoration(
                      labelText: 'Senha',
                      helperText: _criando ? 'Use pelo menos 8 caracteres.' : null,
                      suffixIcon: IconButton(
                        tooltip: _verSenha ? 'Esconder senha' : 'Mostrar senha',
                        icon: Icon(_verSenha ? Icons.visibility_off_rounded : Icons.visibility_rounded),
                        onPressed: () => setState(() => _verSenha = !_verSenha),
                      ),
                    ),
                    onFieldSubmitted: (_) => _enviar(),
                    validator: (v) {
                      if ((v ?? '').isEmpty) return 'Informe sua senha';
                      if (_criando && v!.length < 8) return 'Use pelo menos 8 caracteres';
                      return null;
                    },
                  ),
                  const SizedBox(height: 24),
                  FilledButton(
                    onPressed: _enviando ? null : _enviar,
                    child: _enviando
                        ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.4))
                        : Text(_criando ? 'Criar minha conta' : 'Entrar'),
                  ),
                  const SizedBox(height: 12),
                  TextButton(
                    onPressed: _enviando ? null : () => setState(() => _criando = !_criando),
                    child: Text(_criando ? 'Já tem uma conta? Entre aqui' : 'Ainda não tem conta? Crie a sua gratuitamente'),
                  ),
                ]),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

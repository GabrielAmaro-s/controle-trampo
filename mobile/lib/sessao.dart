import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';
import 'nativo.dart';

class Cartao {
  Cartao(this.id, this.nome);
  final int id;
  final String nome;
}

class Forma {
  Forma(this.id, this.nome);
  final String id;
  final String nome;
}

/// Estado de login e dados que os formulários usam (categorias, cartões...).
class Sessao extends ChangeNotifier {
  bool carregando = true;
  Map<String, dynamic>? usuario;
  List<String> categorias = const [];
  List<String> categoriasEntrada = const [];
  List<Forma> formas = const [];
  List<Cartao> cartoes = const [];
  List<Map<String, String>> etapas = const [];

  bool get logado => usuario != null;
  String get modulos => usuario?['modulos']?.toString() ?? 'pessoal';
  bool get usaPessoal => modulos == 'pessoal' || modulos == 'ambos';
  bool get usaProfissional => modulos == 'profissional' || modulos == 'ambos';
  String get primeiroNome {
    final n = (usuario?['nome'] ?? '').toString().trim();
    return n.isEmpty ? '' : n.split(' ').first;
  }

  Sessao() {
    api.aoExpirar = () => sair();
  }

  /// Abre o app: recupera o token salvo e confere com o servidor.
  Future<void> iniciar() async {
    final prefs = await SharedPreferences.getInstance();
    api.token = prefs.getString('token');
    if (api.token != null) {
      try {
        await atualizar();
      } on ApiErro catch (e) {
        // sem internet: mantém a sessão; token inválido: sai
        if (e.status == 401) await sair();
        if (e.status == 0) usuario = _usuarioSalvo(prefs);
      }
    }
    carregando = false;
    notifyListeners();
  }

  Map<String, dynamic>? _usuarioSalvo(SharedPreferences p) {
    final id = p.getInt('usuario_id');
    if (id == null) return null;
    return {'id': id, 'nome': p.getString('usuario_nome'), 'email': p.getString('usuario_email'), 'modulos': p.getString('usuario_modulos')};
  }

  /// Recarrega usuário, listas e renova o token.
  Future<void> atualizar() async {
    final d = await api.get('/eu');
    usuario = Map<String, dynamic>.from(d['usuario'] as Map);
    categorias = List<String>.from(d['categorias'] as List);
    categoriasEntrada = List<String>.from(d['categoriasEntrada'] as List);
    formas = (d['formas'] as List).map((f) => Forma(f['id'].toString(), f['nome'].toString())).toList();
    cartoes = (d['cartoes'] as List).map((c) => Cartao((c['id'] as num).toInt(), c['nome'].toString())).toList();
    etapas = (d['etapas'] as List).map((e) => {'id': e['id'].toString(), 'nome': e['nome'].toString()}).toList();
    await _guardar(d['token']?.toString() ?? api.token);
    notifyListeners();
  }

  Future<void> _guardar(String? token) async {
    api.token = token;
    final p = await SharedPreferences.getInstance();
    if (token == null) {
      await p.clear();
    } else {
      await p.setString('token', token);
      final u = usuario;
      if (u != null) {
        await p.setInt('usuario_id', (u['id'] as num).toInt());
        await p.setString('usuario_nome', (u['nome'] ?? '').toString());
        await p.setString('usuario_email', (u['email'] ?? '').toString());
        await p.setString('usuario_modulos', (u['modulos'] ?? 'pessoal').toString());
      }
    }
    await Nativo.salvarToken(token);
  }

  Future<void> entrar(String email, String senha) async {
    final d = await api.post('/login', {'email': email, 'senha': senha});
    api.token = d['token'].toString();
    await atualizar();
  }

  Future<void> cadastrar({required String nome, required String email, required String senha, required String modulos}) async {
    final d = await api.post('/cadastro', {'nome': nome, 'email': email, 'senha': senha, 'modulos': modulos});
    api.token = d['token'].toString();
    await atualizar();
  }

  Future<void> sair() async {
    usuario = null;
    cartoes = const [];
    await Nativo.ligarCaptura(false);
    await _guardar(null);
    notifyListeners();
  }
}

import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;

/// Endereço do servidor (o mesmo site do myControl).
const servidor = String.fromEnvironment('SERVIDOR', defaultValue: 'https://mycontrol-app.vercel.app');

class ApiErro implements Exception {
  ApiErro(this.mensagem, [this.status = 0]);
  final String mensagem;
  final int status;
  @override
  String toString() => mensagem;
}

/// Cliente da API /api/v1. Guarda o token da sessão.
class Api {
  String? token;

  /// Chamado quando o servidor diz que a sessão não vale mais.
  void Function()? aoExpirar;

  Map<String, String> get _cabecalhos => {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        if (token != null) 'Authorization': 'Bearer $token',
      };

  Uri _uri(String caminho, [Map<String, String>? query]) => Uri.parse('$servidor/api/v1$caminho').replace(queryParameters: query);

  Future<Map<String, dynamic>> get(String caminho, {Map<String, String>? query}) =>
      _enviar(() => http.get(_uri(caminho, query), headers: _cabecalhos));

  Future<Map<String, dynamic>> post(String caminho, Map<String, dynamic> corpo) =>
      _enviar(() => http.post(_uri(caminho), headers: _cabecalhos, body: jsonEncode(corpo)));

  Future<Map<String, dynamic>> patch(String caminho, Map<String, dynamic> corpo) =>
      _enviar(() => http.patch(_uri(caminho), headers: _cabecalhos, body: jsonEncode(corpo)));

  Future<Map<String, dynamic>> delete(String caminho) => _enviar(() => http.delete(_uri(caminho), headers: _cabecalhos));

  Future<Map<String, dynamic>> _enviar(Future<http.Response> Function() fazer) async {
    http.Response r;
    try {
      r = await fazer().timeout(const Duration(seconds: 25));
    } on SocketException {
      throw ApiErro('Sem conexão com a internet. Confira e tente de novo.');
    } on TimeoutException {
      throw ApiErro('O servidor demorou para responder. Tente de novo.');
    } on http.ClientException {
      throw ApiErro('Não foi possível falar com o servidor. Tente de novo.');
    }
    Map<String, dynamic> dados = {};
    try {
      final d = jsonDecode(utf8.decode(r.bodyBytes));
      if (d is Map<String, dynamic>) dados = d;
    } catch (_) {}
    if (r.statusCode == 401 && token != null) aoExpirar?.call();
    if (r.statusCode >= 400) {
      throw ApiErro(dados['erro']?.toString() ?? 'Algo deu errado (erro ${r.statusCode}). Tente de novo.', r.statusCode);
    }
    return dados;
  }
}

final api = Api();

import 'dart:io';

import 'package:flutter/services.dart';

/// Ponte com o código Android (leitura das notificações dos bancos).
class Nativo {
  static const _canal = MethodChannel('app.mycontrol/nativo');

  static bool get disponivel => Platform.isAndroid;

  static Future<T?> _chamar<T>(String metodo, [Map<String, dynamic>? args]) async {
    if (!disponivel) return null;
    try {
      return await _canal.invokeMethod<T>(metodo, args);
    } on MissingPluginException {
      return null;
    } on PlatformException {
      return null;
    }
  }

  /// O serviço que lê as notificações usa o mesmo token do app.
  static Future<void> salvarToken(String? token) => _chamar('setToken', {'token': token});
  static Future<bool> temAcessoNotificacoes() async => await _chamar<bool>('acessoNotificacoes') ?? false;
  static Future<void> abrirAcessoNotificacoes() => _chamar('abrirAcessoNotificacoes');
  static Future<bool> capturaLigada() async => await _chamar<bool>('capturaLigada') ?? false;
  static Future<void> ligarCaptura(bool ligada) => _chamar('setCaptura', {'ligada': ligada});
  static Future<void> pedirPermissaoAvisos() => _chamar('pedirPermissaoAvisos');
  static Future<void> testar() => _chamar('testar');

  static Future<List<String>> historico() async {
    final l = await _chamar<List<Object?>>('historico');
    return (l ?? const []).map((e) => e.toString()).toList();
  }

  static Future<List<String>> bancos() async {
    final l = await _chamar<List<Object?>>('bancos');
    return (l ?? const []).map((e) => e.toString()).toList();
  }
}

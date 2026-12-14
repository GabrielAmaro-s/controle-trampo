import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'sessao.dart';
import 'tema.dart';
import 'telas/entrar.dart';
import 'telas/inicio.dart';

final sessao = Sessao();

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await initializeDateFormatting('pt_BR');
  runApp(const MyControlApp());
  sessao.iniciar();
}

class MyControlApp extends StatelessWidget {
  const MyControlApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'myControl',
      debugShowCheckedModeBanner: false,
      theme: tema(Brightness.light),
      darkTheme: tema(Brightness.dark),
      locale: const Locale('pt', 'BR'),
      supportedLocales: const [Locale('pt', 'BR')],
      localizationsDelegates: const [GlobalMaterialLocalizations.delegate, GlobalWidgetsLocalizations.delegate, GlobalCupertinoLocalizations.delegate],
      home: ListenableBuilder(
        listenable: sessao,
        builder: (context, _) {
          if (sessao.carregando) return const Scaffold(body: Center(child: CircularProgressIndicator()));
          return sessao.logado ? const Inicio() : const Entrar();
        },
      ),
    );
  }
}

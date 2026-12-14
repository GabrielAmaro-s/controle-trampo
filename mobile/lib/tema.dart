import 'package:flutter/material.dart';

const corMarca = Color(0xFF0F766E);
const corMarcaClara = Color(0xFF14B8A6);
const corFundoEscuro = Color(0xFF0F172A);
const corPositivo = Color(0xFF16A34A);
const corNegativo = Color(0xFFDC2626);
const corAviso = Color(0xFFD97706);

ThemeData tema(Brightness brilho) {
  final escuro = brilho == Brightness.dark;
  final esquema = ColorScheme.fromSeed(
    seedColor: corMarca,
    brightness: brilho,
    primary: escuro ? corMarcaClara : corMarca,
    surface: escuro ? corFundoEscuro : const Color(0xFFF8FAFC),
  );
  final base = ThemeData(useMaterial3: true, colorScheme: esquema, brightness: brilho);
  return base.copyWith(
    scaffoldBackgroundColor: esquema.surface,
    appBarTheme: AppBarTheme(backgroundColor: esquema.surface, surfaceTintColor: Colors.transparent, centerTitle: false, elevation: 0),
    cardTheme: CardThemeData(
      elevation: 0,
      margin: EdgeInsets.zero,
      color: escuro ? const Color(0xFF16213A) : Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: BorderSide(color: escuro ? const Color(0xFF243250) : const Color(0xFFE2E8F0)),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
      filled: true,
      fillColor: escuro ? const Color(0xFF16213A) : Colors.white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(52), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
    ),
    chipTheme: base.chipTheme.copyWith(shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(99))),
    snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
  );
}

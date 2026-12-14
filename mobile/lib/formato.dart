import 'package:intl/intl.dart';

final _moeda = NumberFormat.currency(locale: 'pt_BR', symbol: r'R$');

/// R$ 1.234,56
String moeda(num? v) => _moeda.format(v ?? 0);

/// Aceita "12,50", "1.234,56", "12.5" e "R$ 30".
double lerValor(String s) {
  final limpo = s.replaceAll(RegExp(r'[^\d,.-]'), '');
  if (limpo.isEmpty) return 0;
  final n = limpo.contains(',') ? double.tryParse(limpo.replaceAll('.', '').replaceAll(',', '.')) : double.tryParse(limpo);
  if (n == null || n.isNaN) return 0;
  return (n * 100).roundToDouble() / 100;
}

const meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const mesesCurtos = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

String doisDigitos(int n) => n.toString().padLeft(2, '0');

/// "2026-12-14" → "14/12/2026"
String dataBR(String? iso) {
  if (iso == null || iso.length < 10) return '';
  return '${iso.substring(8, 10)}/${iso.substring(5, 7)}/${iso.substring(0, 4)}';
}

/// "2026-12-14" → "14 dez"
String dataCurta(String? iso) {
  if (iso == null || iso.length < 10) return '';
  return '${int.parse(iso.substring(8, 10))} ${mesesCurtos[int.parse(iso.substring(5, 7)) - 1]}';
}

String isoDe(DateTime d) => '${d.year}-${doisDigitos(d.month)}-${doisDigitos(d.day)}';
String hojeIso() => isoDe(DateTime.now());
String mesAtual() => hojeIso().substring(0, 7);

/// "2026-12" → "Dezembro de 2026"
String mesLongo(String ym) {
  final nome = meses[int.parse(ym.substring(5, 7)) - 1];
  return '${nome[0].toUpperCase()}${nome.substring(1)} de ${ym.substring(0, 4)}';
}

/// Soma n meses a "YYYY-MM".
String somaMes(String ym, int n) {
  final total = int.parse(ym.substring(0, 4)) * 12 + int.parse(ym.substring(5, 7)) - 1 + n;
  return '${total ~/ 12}-${doisDigitos(total % 12 + 1)}';
}

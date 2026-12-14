import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:mycontrol/formato.dart';

void main() {
  setUpAll(() => initializeDateFormatting('pt_BR'));

  test('lê valores digitados em reais', () {
    expect(lerValor('45,90'), 45.9);
    expect(lerValor('1.234,56'), 1234.56);
    expect(lerValor(r'R$ 30'), 30);
    expect(lerValor('12.5'), 12.5);
    expect(lerValor(''), 0);
  });

  test('formata moeda', () {
    expect(moeda(1234.5).replaceAll(' ', ' '), r'R$ 1.234,50');
  });

  test('meses', () {
    expect(somaMes('2026-12', 1), '2027-01');
    expect(somaMes('2026-01', -1), '2025-12');
    expect(mesLongo('2026-12'), 'Dezembro de 2026');
    expect(dataBR('2026-12-14'), '14/12/2026');
    expect(dataCurta('2026-12-04'), '4 dez');
  });
}

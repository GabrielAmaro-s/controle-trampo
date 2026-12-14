package app.mycontrol.mycontrol

import android.content.Intent
import android.os.Build
import android.provider.Settings
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

/** Tela do app (Flutter) + canal com o código nativo da captura de notificações. */
class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "app.mycontrol/nativo").setMethodCallHandler { call, result ->
            when (call.method) {
                "setToken" -> {
                    Captura.salvarToken(this, call.argument<String>("token"))
                    result.success(null)
                }
                "acessoNotificacoes" -> result.success(Captura.temAcesso(this))
                "abrirAcessoNotificacoes" -> {
                    startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    result.success(null)
                }
                "capturaLigada" -> result.success(Captura.ligada(this))
                "setCaptura" -> {
                    Captura.ligar(this, call.argument<Boolean>("ligada") ?: false)
                    result.success(null)
                }
                "pedirPermissaoAvisos" -> {
                    if (Build.VERSION.SDK_INT >= 33) requestPermissions(arrayOf("android.permission.POST_NOTIFICATIONS"), 41)
                    result.success(null)
                }
                "testar" -> {
                    Captura.enviar(applicationContext, "", "", "teste")
                    result.success(null)
                }
                "historico" -> result.success(Captura.historico(this))
                "bancos" -> result.success(Captura.BANCOS.values.distinct().sorted())
                else -> result.notImplemented()
            }
        }
    }
}

package app.mycontrol.mycontrol

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * Recebe as notificações do celular. Só olha as dos apps de banco da lista e
 * só as que falam de valor (R$). O resto é ignorado aqui mesmo, sem sair do aparelho.
 */
class BancoListener : NotificationListenerService() {
    private val recentes = LinkedHashMap<String, Long>()

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        if (!Captura.ligada(this)) return
        val banco = Captura.BANCOS[sbn.packageName] ?: return
        val n = sbn.notification ?: return
        if ((n.flags and Notification.FLAG_GROUP_SUMMARY) != 0) return

        val extras = n.extras
        val titulo = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
        val texto = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString().orEmpty()
        if (!"$titulo $texto".contains("R$")) return

        // o mesmo aviso costuma ser repostado (atualização da notificação): manda só uma vez
        val chave = "${sbn.packageName}|$titulo|$texto"
        val agora = System.currentTimeMillis()
        synchronized(recentes) {
            recentes.entries.removeAll { agora - it.value > 10 * 60 * 1000 }
            if (recentes.containsKey(chave)) return
            recentes[chave] = agora
        }
        Captura.enviar(applicationContext, titulo, texto, banco)
    }
}

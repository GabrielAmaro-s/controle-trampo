package app.mycontrol.mycontrol

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build
import android.provider.Settings
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.concurrent.thread

/** Envio das notificações de banco para o myControl, com fila para quando estiver sem internet. */
object Captura {
    private const val SERVIDOR = "https://mycontrol-app.vercel.app"
    private const val PREFS = "mycontrol_captura"
    private const val CANAL = "lancamentos"

    /** Pacote do app → nome do banco. */
    val BANCOS: Map<String, String> = mapOf(
        "com.nu.production" to "Nubank",
        "br.com.intermedium" to "Inter",
        "com.itau" to "Itaú",
        "com.itau.iti" to "iti",
        "br.com.itau.personnalite" to "Itaú",
        "com.bradesco" to "Bradesco",
        "br.com.bradesco.next" to "Next",
        "com.santander.app" to "Santander",
        "br.com.bb.android" to "Banco do Brasil",
        "br.com.gabba.Caixa" to "Caixa",
        "br.gov.caixa.tem" to "Caixa Tem",
        "com.c6bank.app" to "C6 Bank",
        "com.picpay" to "PicPay",
        "com.mercadopago.wallet" to "Mercado Pago",
        "br.com.uol.ps.myaccount" to "PagBank",
        "br.com.neon" to "Neon",
        "com.btg.pactual.banking" to "BTG",
        "br.com.original.bank" to "Original",
        "br.com.sicredi.app.mobile" to "Sicredi",
        "com.sicoob.sicoobmobile" to "Sicoob",
        "br.com.banrisul" to "Banrisul",
        "br.com.xp.carteira" to "XP",
        "com.willbank" to "Will Bank",
    )

    private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun salvarToken(c: Context, token: String?) {
        prefs(c).edit().apply { if (token == null) remove("token") else putString("token", token) }.apply()
        if (token != null) thread { reenviarPendentes(c.applicationContext) }
    }

    fun ligada(c: Context) = prefs(c).getBoolean("ligada", false) && prefs(c).getString("token", null) != null
    fun ligar(c: Context, sim: Boolean) = prefs(c).edit().putBoolean("ligada", sim).apply()

    fun temAcesso(c: Context): Boolean {
        val ativos = Settings.Secure.getString(c.contentResolver, "enabled_notification_listeners") ?: return false
        return ativos.split(":").any { it.startsWith("${c.packageName}/") }
    }

    fun historico(c: Context): List<String> {
        val arr = JSONArray(prefs(c).getString("historico", "[]"))
        return (0 until arr.length()).map { arr.getString(it) }
    }

    @Synchronized
    private fun registrar(c: Context, msg: String) {
        val hora = SimpleDateFormat("dd/MM HH:mm", Locale("pt", "BR")).format(Date())
        val atual = historico(c).toMutableList()
        atual.add(0, "$hora · $msg")
        prefs(c).edit().putString("historico", JSONArray(atual.take(20)).toString()).apply()
    }

    @Synchronized
    private fun mexerPendentes(c: Context, mudar: (JSONArray) -> JSONArray): JSONArray {
        val novo = mudar(JSONArray(prefs(c).getString("pendentes", "[]")))
        prefs(c).edit().putString("pendentes", novo.toString()).apply()
        return novo
    }

    /** Envia em segundo plano. Sem internet, guarda para mandar depois (até 50 avisos). */
    fun enviar(c: Context, titulo: String, texto: String, banco: String) {
        val corpo = JSONObject().put("titulo", titulo).put("texto", texto).put("app", banco)
        thread {
            when (val r = postar(c, corpo)) {
                null -> {
                    mexerPendentes(c) { arr -> if (arr.length() < 50) arr.put(corpo) else arr }
                    registrar(c, "Sem internet. Vai ser enviado depois: $titulo")
                }
                else -> {
                    registrar(c, r.second)
                    if (r.first == "gasto" || r.first == "entrada") avisar(c, r.second)
                    reenviarPendentes(c)
                }
            }
        }
    }

    private fun reenviarPendentes(c: Context) {
        val pendentes = mexerPendentes(c) { it }
        if (pendentes.length() == 0) return
        val sobrou = JSONArray()
        for (i in 0 until pendentes.length()) {
            val corpo = pendentes.getJSONObject(i)
            val r = postar(c, corpo)
            if (r == null) sobrou.put(corpo) else registrar(c, r.second)
        }
        mexerPendentes(c) { sobrou }
    }

    /** Devolve (tipo, mensagem) ou null se não conseguiu falar com o servidor. */
    private fun postar(c: Context, corpo: JSONObject): Pair<String, String>? {
        val token = prefs(c).getString("token", null) ?: return Pair("erro", "Entre no app para as compras serem lançadas.")
        return try {
            val con = URL("$SERVIDOR/api/v1/notificacao").openConnection() as HttpURLConnection
            con.requestMethod = "POST"
            con.connectTimeout = 15000
            con.readTimeout = 20000
            con.doOutput = true
            con.setRequestProperty("Content-Type", "application/json; charset=utf-8")
            con.setRequestProperty("Authorization", "Bearer $token")
            con.outputStream.use { it.write(corpo.toString().toByteArray(Charsets.UTF_8)) }
            val codigo = con.responseCode
            val txt = (if (codigo >= 400) con.errorStream else con.inputStream)?.bufferedReader()?.use { it.readText() }.orEmpty()
            con.disconnect()
            if (codigo == 401) return Pair("erro", "Sessão expirada. Abra o myControl e entre de novo.")
            val json = runCatching { JSONObject(txt) }.getOrNull()
            Pair(json?.optString("tipo").orEmpty().ifEmpty { "erro" }, json?.optString("mensagem")?.ifEmpty { null } ?: json?.optString("erro") ?: "Resposta $codigo")
        } catch (e: IOException) {
            null
        }
    }

    /** Aviso discreto: "Lançado R$ 32,90 em Uber no Nubank (Transporte)." */
    private fun avisar(c: Context, msg: String) {
        val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CANAL) == null) {
            nm.createNotificationChannel(NotificationChannel(CANAL, "Lançamentos automáticos", NotificationManager.IMPORTANCE_LOW))
        }
        val b = if (Build.VERSION.SDK_INT >= 26) android.app.Notification.Builder(c, CANAL) else @Suppress("DEPRECATION") android.app.Notification.Builder(c)
        val n = b.setSmallIcon(android.R.drawable.stat_notify_more)
            .setContentTitle("myControl")
            .setContentText(msg)
            .setStyle(android.app.Notification.BigTextStyle().bigText(msg))
            .setAutoCancel(true)
            .build()
        runCatching { nm.notify((System.currentTimeMillis() % 100000).toInt(), n) }
    }
}

const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys')
const { createClient } = require('@supabase/supabase-js')
const QRCode = require('qrcode')
const pino = require('pino')
const express = require('express')

// ─── Servidor Express para ver el QR desde el navegador ───────────────────────
const app = express()
const PORT = process.env.PORT || 8080
let qrImageData = null
let estadoConexion = 'esperando'

app.get('/', (req, res) => {
  if (estadoConexion === 'conectado') {
    return res.send(`
      <html><body style="font-family:sans-serif;text-align:center;padding:40px;background:#111;color:#fff">
        <h2 style="color:#25D366">✅ WhatsApp Conectado</h2>
        <p>El monitor está activo y escuchando mensajes.</p>
      </body></html>
    `)
  }
  if (!qrImageData) {
    return res.send(`
      <html><body style="font-family:sans-serif;text-align:center;padding:40px;background:#111;color:#fff">
        <h2>⏳ Conectando con WhatsApp...</h2>
        <p>Espera unos segundos y recarga la página.</p>
        <script>setTimeout(()=>location.reload(), 4000)</script>
      </body></html>
    `)
  }
  res.send(`
    <html><body style="font-family:sans-serif;text-align:center;padding:40px;background:#111;color:#fff">
      <h2>📱 Escanea con WhatsApp</h2>
      <p>WhatsApp → Dispositivos vinculados → Vincular dispositivo</p>
      <img src="${qrImageData}" style="max-width:300px;border:4px solid #25D366;border-radius:12px"/>
      <p style="color:#666;font-size:13px">Se refresca automáticamente cada 20 segundos</p>
      <script>setTimeout(()=>location.reload(), 20000)</script>
    </body></html>
  `)
})

app.listen(PORT, () => console.log(`🌐 Servidor QR en puerto ${PORT}`))

// ─── Supabase ──────────────────────────────────────────────────────────────────
let supabase = null

function iniciarSupabase() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_KEY
  console.log('🔍 SUPABASE_URL:', url ? url : 'NO ENCONTRADA')
  console.log('🔍 SUPABASE_KEY:', key ? '***presente***' : 'NO ENCONTRADA')
  if (!url || !key) {
    console.error('❌ Variables de entorno faltantes')
    process.exit(1)
  }
  supabase = createClient(url, key)
  console.log('✅ Supabase inicializado')
}

async function guardarMensaje({ grupo, remitente, texto, tipo, fecha }) {
  const { error } = await supabase.from('mensajes_whatsapp').insert([{
    grupo, remitente, texto, tipo, fecha
  }])
  if (error) console.error('❌ Error Supabase:', error.message)
}

// ─── Conexión principal a WhatsApp ─────────────────────────────────────────────
async function conectar() {
  const { state, saveCreds } = await useMultiFileAuthState('./auth_info')

  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false,
    browser: ['Ubuntu', 'Chrome', '22.0.0'],
    connectTimeoutMs: 60000,
    defaultQueryTimeoutMs: 60000,
    keepAliveIntervalMs: 10000,
    retryRequestDelayMs: 2000,
    maxMsgRetryCount: 5,
    generateHighQualityLinkPreview: false,
    syncFullHistory: false
  })

  sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      estadoConexion = 'esperando_scan'
      qrImageData = await QRCode.toDataURL(qr)
      console.log('📱 QR generado — abre la URL para escanearlo')
    }
    if (connection === 'close') {
      estadoConexion = 'desconectado'
      qrImageData = null
      const codigo = lastDisconnect?.error?.output?.statusCode
      const reconectar = codigo !== DisconnectReason.loggedOut
      console.log(`⚠️ Conexión cerrada. Código: ${codigo}. Reconectando: ${reconectar}`)
      if (reconectar) setTimeout(conectar, 5000)
    }
    if (connection === 'open') {
      estadoConexion = 'conectado'
      qrImageData = null
      console.log('✅ WhatsApp conectado y escuchando')
    }
  })

  sock.ev.on('creds.update', saveCreds)

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return
    for (const msg of messages) {
      if (!msg.message) continue
      if (msg.key.fromMe) continue
      const esGrupo = msg.key.remoteJid?.endsWith('@g.us')
      if (!esGrupo) continue

      const grupo = msg.key.remoteJid
      const remitente = msg.key.participant || msg.key.remoteJid
      const fecha = new Date(msg.messageTimestamp * 1000).toISOString()

      let texto = null
      let tipo = 'texto'

      if (msg.message.conversation) {
        texto = msg.message.conversation
      } else if (msg.message.extendedTextMessage?.text) {
        texto = msg.message.extendedTextMessage.text
      } else if (msg.message.imageMessage) {
        texto = msg.message.imageMessage.caption || null
        tipo = 'imagen'
      } else if (msg.message.videoMessage) {
        texto = msg.message.videoMessage.caption || null
        tipo = 'video'
      } else if (msg.message.documentMessage) {
        texto = msg.message.documentMessage.fileName || null
        tipo = 'documento'
      } else if (msg.message.audioMessage) {
        tipo = 'audio'
      } else if (msg.message.stickerMessage) {
        tipo = 'sticker'
      } else {
        tipo = 'otro'
      }

      console.log(`[${fecha}] ${remitente.split('@')[0]}: ${texto || `[${tipo}]`}`)
      await guardarMensaje({ grupo, remitente, texto, tipo, fecha })
    }
  })
}

iniciarSupabase()
conectar()


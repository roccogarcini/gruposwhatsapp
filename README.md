# WhatsApp Monitor

Monitor de grupos de WhatsApp en tiempo real. Guarda todos los mensajes en Supabase.

## Stack
- Baileys (Node.js) — conexión a WhatsApp
- Express — servidor web para escanear el QR
- Supabase — base de datos
- Railway — servidor 24/7

## Deploy

### 1. Supabase
1. Crea proyecto en supabase.com
2. Ve a SQL Editor y ejecuta el contenido de `supabase_setup.sql`
3. Copia tu `Project URL` y `anon/public key` de Settings → API

### 2. GitHub
1. Crea un repositorio nuevo en github.com
2. Sube estos archivos

### 3. Railway
1. Entra a railway.app con tu cuenta de GitHub
2. New Project → Deploy from GitHub repo → selecciona este repo
3. En Variables agrega:
   - `SUPABASE_URL` = tu Project URL
   - `SUPABASE_KEY` = tu anon key
4. Railway te da una URL pública automáticamente

### 4. Vincular WhatsApp
1. Abre la URL pública que Railway te asignó
2. Verás un código QR
3. En WhatsApp del número secundario → Dispositivos vinculados → Vincular dispositivo → escanea el QR
4. Listo — el bot empieza a escuchar todos los grupos de ese número

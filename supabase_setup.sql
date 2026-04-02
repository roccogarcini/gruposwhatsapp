-- Ejecuta esto en el SQL Editor de Supabase

CREATE TABLE mensajes_whatsapp (
  id          BIGSERIAL PRIMARY KEY,
  grupo       TEXT NOT NULL,
  remitente   TEXT NOT NULL,
  texto       TEXT,
  tipo        TEXT DEFAULT 'texto',
  fecha       TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Índices para consultas rápidas
CREATE INDEX idx_grupo  ON mensajes_whatsapp (grupo);
CREATE INDEX idx_fecha  ON mensajes_whatsapp (fecha);
CREATE INDEX idx_remitente ON mensajes_whatsapp (remitente);

-- Vista de estadísticas por participante
CREATE VIEW stats_participantes AS
SELECT
  grupo,
  remitente,
  COUNT(*) AS total_mensajes,
  COUNT(CASE WHEN tipo = 'texto' THEN 1 END) AS textos,
  COUNT(CASE WHEN tipo = 'imagen' THEN 1 END) AS imagenes,
  COUNT(CASE WHEN tipo = 'audio'  THEN 1 END) AS audios,
  MIN(fecha) AS primer_mensaje,
  MAX(fecha) AS ultimo_mensaje
FROM mensajes_whatsapp
GROUP BY grupo, remitente
ORDER BY total_mensajes DESC;

-- Vista de actividad por hora del día
CREATE VIEW stats_por_hora AS
SELECT
  grupo,
  EXTRACT(HOUR FROM fecha AT TIME ZONE 'America/Mexico_City') AS hora,
  COUNT(*) AS mensajes
FROM mensajes_whatsapp
GROUP BY grupo, hora
ORDER BY grupo, hora;

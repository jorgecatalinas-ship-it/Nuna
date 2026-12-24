-- ============================================================================
-- Proyecto X - Esquema de Base de Datos en Supabase (PostgreSQL)
-- Ejecutar este script completo en el SQL Editor de Supabase.
-- ============================================================================

-- 1. Extensiones necesarias
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Tablas principales

-- Tiendas
CREATE TABLE IF NOT EXISTS public.stores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Usuarios (Comerciales y Responsables)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ldap TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('Comercial', 'Responsable')),
  pin TEXT, -- Obligatorio solo si role = 'Responsable'
  store_id UUID REFERENCES public.stores(id) ON DELETE SET NULL,
  jornada TEXT NOT NULL DEFAULT '40h',
  is_connected BOOLEAN NOT NULL DEFAULT false,
  last_seen_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_responsable_pin CHECK (
    (role = 'Responsable' AND pin IS NOT NULL AND length(trim(pin)) > 0)
    OR (role = 'Comercial')
  )
);

-- KPIs configurables
CREATE TABLE IF NOT EXISTS public.kpis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  color TEXT DEFAULT NULL,
  store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Migraciones idempotentes para instalaciones existentes
ALTER TABLE public.kpis ADD COLUMN IF NOT EXISTS color TEXT DEFAULT NULL;
ALTER TABLE public.kpis ADD COLUMN IF NOT EXISTS store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE DEFAULT NULL;

-- Ventas del día actual (un registro por usuario y KPI)
-- updated_at permite desempatar mostrando primero a quien alcanzó antes la cifra.
CREATE TABLE IF NOT EXISTS public.daily_sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  kpi_id UUID NOT NULL REFERENCES public.kpis(id) ON DELETE CASCADE,
  count INTEGER NOT NULL DEFAULT 0 CHECK (count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, kpi_id)
);

-- Histórico de días cerrados (resumen general del día + mejor en volumen)
CREATE TABLE IF NOT EXISTS public.daily_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_date DATE NOT NULL UNIQUE,
  best_volume_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  best_volume_display_name TEXT,
  best_volume_ldap TEXT,
  best_volume_store_name TEXT,
  best_volume_total INTEGER NOT NULL DEFAULT 0,
  -- En caso de empate en volumen, guardamos los 2 primeros en formato JSONB
  best_volume_winners JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_sales_day INTEGER NOT NULL DEFAULT 0,
  closed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Histórico de ganadores por cada KPI en un día cerrado
CREATE TABLE IF NOT EXISTS public.daily_history_kpi_winners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  history_id UUID NOT NULL REFERENCES public.daily_history(id) ON DELETE CASCADE,
  kpi_id UUID REFERENCES public.kpis(id) ON DELETE SET NULL,
  kpi_name TEXT NOT NULL,
  store_id UUID REFERENCES public.stores(id) ON DELETE SET NULL DEFAULT NULL,
  -- Lista de ganadores (máximo 2 en caso de empate) con { user_id, display_name, ldap, store_name, count }
  winners JSONB NOT NULL DEFAULT '[]'::jsonb,
  top_count INTEGER NOT NULL DEFAULT 0
);

ALTER TABLE public.daily_history_kpi_winners ADD COLUMN IF NOT EXISTS store_id UUID REFERENCES public.stores(id) ON DELETE SET NULL DEFAULT NULL;

-- Histórico de ventas totales por tienda y KPI en un día cerrado
CREATE TABLE IF NOT EXISTS public.daily_history_store_sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  history_id UUID NOT NULL REFERENCES public.daily_history(id) ON DELETE CASCADE,
  store_id UUID REFERENCES public.stores(id) ON DELETE SET NULL,
  store_name TEXT NOT NULL,
  kpi_id UUID REFERENCES public.kpis(id) ON DELETE SET NULL,
  kpi_name TEXT NOT NULL,
  kpi_store_id UUID REFERENCES public.stores(id) ON DELETE SET NULL DEFAULT NULL,
  total_count INTEGER NOT NULL DEFAULT 0
);

-- ============================================================================
-- 3. Índices para rendimiento en tiempo real
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_daily_sales_kpi_count ON public.daily_sales (kpi_id, count DESC, updated_at ASC);
CREATE INDEX IF NOT EXISTS idx_daily_sales_user ON public.daily_sales (user_id);
CREATE INDEX IF NOT EXISTS idx_users_store ON public.users (store_id);
CREATE INDEX IF NOT EXISTS idx_daily_history_date ON public.daily_history (sale_date DESC);
CREATE INDEX IF NOT EXISTS idx_daily_history_store_sales_history ON public.daily_history_store_sales (history_id);

-- ============================================================================
-- 4. Datos iniciales (Seed)
-- ============================================================================

-- Tienda inicial: Alcalá
INSERT INTO public.stores (name)
VALUES ('Alcalá')
ON CONFLICT (name) DO NOTHING;

-- Primer usuario Responsable: Jcatalim
INSERT INTO public.users (ldap, display_name, role, pin, store_id, jornada)
SELECT
  'Jcatalim',
  'Jcatalim',
  'Responsable',
  '900749',
  s.id,
  '40h'
FROM public.stores s
WHERE s.name = 'Alcalá'
ON CONFLICT (ldap) DO NOTHING;

-- KPIs iniciales
INSERT INTO public.kpis (name, sort_order) VALUES
  ('Pospago RS', 1),
  ('Pospago EM', 2),
  ('Fijo RS', 3),
  ('Fijo EM', 4),
  ('Renove multi', 5),
  ('Renove primario', 6),
  ('Energía', 7)
ON CONFLICT (name) DO NOTHING;

-- ============================================================================
-- 5. Funciones RPC para operaciones atómicas y cierre diario
-- ============================================================================

-- Incrementar o decrementar venta de forma segura (+1 / -1)
CREATE OR REPLACE FUNCTION public.adjust_sale(
  p_user_id UUID,
  p_kpi_id UUID,
  p_delta INTEGER
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_new_count INTEGER;
BEGIN
  INSERT INTO public.daily_sales (user_id, kpi_id, count, updated_at)
  VALUES (p_user_id, p_kpi_id, GREATEST(0, p_delta), now())
  ON CONFLICT (user_id, kpi_id)
  DO UPDATE SET
    count = GREATEST(0, public.daily_sales.count + p_delta),
    updated_at = now()
  RETURNING count INTO v_new_count;

  RETURN v_new_count;
END;
$$;

-- Actualizar estado de conexión (heartbeat / login / logout)
CREATE OR REPLACE FUNCTION public.set_user_connection(
  p_user_id UUID,
  p_connected BOOLEAN
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.users
  SET
    is_connected = p_connected,
    last_seen_at = CASE WHEN p_connected THEN now() ELSE last_seen_at END
  WHERE id = p_user_id;
END;
$$;

-- Función de Cierre Diario (22:00 Europe/Madrid)
-- 1. Calcula el mejor comercial en volumen (hasta 2 si hay empate)
-- 2. Calcula el mejor comercial por cada KPI (hasta 2 si hay empate)
-- 3. Guarda todo en daily_history y daily_history_kpi_winners
-- 4. Limpia daily_sales
-- 5. Desconecta a todos los usuarios (is_connected = false)
CREATE OR REPLACE FUNCTION public.close_sales_day(
  p_target_date DATE DEFAULT (now() AT TIME ZONE 'Europe/Madrid')::DATE
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_history_id UUID;
  v_total_day INTEGER := 0;
  v_best_vol_total INTEGER := 0;
  v_best_vol_winners JSONB := '[]'::jsonb;
  v_first_vol JSONB;
  v_kpi RECORD;
  v_kpi_top INTEGER;
  v_kpi_winners JSONB;
BEGIN
  -- Evitar duplicados si ya se cerró esa fecha
  DELETE FROM public.daily_history WHERE sale_date = p_target_date;

  -- Total de ventas del día
  SELECT COALESCE(SUM(count), 0) INTO v_total_day FROM public.daily_sales;

  -- Calcular máximo volumen por usuario
  WITH user_volumes AS (
    SELECT
      u.id AS user_id,
      u.display_name,
      u.ldap,
      COALESCE(s.name, 'Sin tienda') AS store_name,
      SUM(ds.count)::INTEGER AS total_count,
      MAX(ds.updated_at) AS reached_at
    FROM public.daily_sales ds
    JOIN public.users u ON u.id = ds.user_id
    LEFT JOIN public.stores s ON s.id = u.store_id
    WHERE ds.count > 0
    GROUP BY u.id, u.display_name, u.ldap, s.name
  ),
  max_vol AS (
    SELECT COALESCE(MAX(total_count), 0) AS max_total FROM user_volumes
  ),
  top_vol_users AS (
    SELECT uv.*
    FROM user_volumes uv, max_vol mv
    WHERE uv.total_count = mv.max_total AND mv.max_total > 0
    ORDER BY uv.reached_at ASC
    LIMIT 2
  )
  SELECT
    COALESCE(MAX(total_count), 0),
    COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'user_id', user_id,
          'display_name', display_name,
          'ldap', ldap,
          'store_name', store_name,
          'count', total_count
        )
        ORDER BY reached_at ASC
      ),
      '[]'::jsonb
    )
  INTO v_best_vol_total, v_best_vol_winners
  FROM top_vol_users;

  v_first_vol := CASE
    WHEN jsonb_array_length(v_best_vol_winners) > 0 THEN v_best_vol_winners->0
    ELSE NULL
  END;

  -- Insertar cabecera del histórico del día
  INSERT INTO public.daily_history (
    sale_date,
    best_volume_user_id,
    best_volume_display_name,
    best_volume_ldap,
    best_volume_store_name,
    best_volume_total,
    best_volume_winners,
    total_sales_day,
    closed_at
  ) VALUES (
    p_target_date,
    (v_first_vol->>'user_id')::UUID,
    v_first_vol->>'display_name',
    v_first_vol->>'ldap',
    v_first_vol->>'store_name',
    v_best_vol_total,
    v_best_vol_winners,
    v_total_day,
    now()
  )
  RETURNING id INTO v_history_id;

  -- Calcular ganadores por cada KPI (máximo 2 en caso de empate)
  FOR v_kpi IN SELECT id, name, store_id FROM public.kpis ORDER BY sort_order ASC, name ASC LOOP
    WITH kpi_scores AS (
      SELECT
        u.id AS user_id,
        u.display_name,
        u.ldap,
        COALESCE(s.name, 'Sin tienda') AS store_name,
        ds.count,
        ds.updated_at
      FROM public.daily_sales ds
      JOIN public.users u ON u.id = ds.user_id
      LEFT JOIN public.stores s ON s.id = u.store_id
      WHERE ds.kpi_id = v_kpi.id AND ds.count > 0
    ),
    max_score AS (
      SELECT COALESCE(MAX(count), 0) AS max_c FROM kpi_scores
    ),
    top_kpi_users AS (
      SELECT ks.*
      FROM kpi_scores ks, max_score ms
      WHERE ks.count = ms.max_c AND ms.max_c > 0
      ORDER BY ks.updated_at ASC
      LIMIT 2
    )
    SELECT
      COALESCE(MAX(count), 0),
      COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'user_id', user_id,
            'display_name', display_name,
            'ldap', ldap,
            'store_name', store_name,
            'count', count
          )
          ORDER BY updated_at ASC
        ),
        '[]'::jsonb
      )
    INTO v_kpi_top, v_kpi_winners
    FROM top_kpi_users;

    INSERT INTO public.daily_history_kpi_winners (
      history_id,
      kpi_id,
      kpi_name,
      store_id,
      winners,
      top_count
    ) VALUES (
      v_history_id,
      v_kpi.id,
      v_kpi.name,
      v_kpi.store_id,
      v_kpi_winners,
      v_kpi_top
    );
  END LOOP;

  -- Guardar el resumen total de ventas por cada tienda y KPI del día cerrado
  INSERT INTO public.daily_history_store_sales (
    history_id,
    store_id,
    store_name,
    kpi_id,
    kpi_name,
    kpi_store_id,
    total_count
  )
  SELECT
    v_history_id,
    s.id,
    s.name,
    k.id,
    k.name,
    k.store_id,
    COALESCE(SUM(ds.count), 0)::INTEGER
  FROM public.stores s
  CROSS JOIN public.kpis k
  LEFT JOIN public.users u ON u.store_id = s.id
  LEFT JOIN public.daily_sales ds ON ds.user_id = u.id AND ds.kpi_id = k.id
  WHERE k.store_id IS NULL OR k.store_id = s.id
  GROUP BY s.id, s.name, k.id, k.name, k.store_id, k.sort_order;

  -- Limpiar todas las ventas del día para empezar de cero
  DELETE FROM public.daily_sales;

  -- Desconectar a todos los usuarios
  UPDATE public.users SET is_connected = false;

  RETURN v_history_id;
END;
$$;

-- Wrapper para cron que verifica exactamente las 22:00 en Europe/Madrid
-- (Maneja automáticamente cambio de horario verano/invierno CET/CEST)
CREATE OR REPLACE FUNCTION public.cron_close_sales_day_madrid()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_madrid_now TIMESTAMP;
BEGIN
  v_madrid_now := now() AT TIME ZONE 'Europe/Madrid';
  IF EXTRACT(HOUR FROM v_madrid_now) = 22 THEN
    PERFORM public.close_sales_day(v_madrid_now::DATE);
  END IF;
END;
$$;

-- ============================================================================
-- 6. Habilitar Realtime en las tablas necesarias (idempotente)
-- ============================================================================
DO $$
DECLARE
  v_table TEXT;
BEGIN
  FOREACH v_table IN ARRAY ARRAY['daily_sales', 'users', 'kpis', 'stores', 'daily_history', 'daily_history_store_sales'] LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = v_table
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
    END IF;
  END LOOP;
END $$;

-- ============================================================================
-- 7. Seguridad (RLS) - Políticas para acceso desde la App Web
-- ============================================================================
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kpis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_history_kpi_winners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_history_store_sales ENABLE ROW LEVEL SECURITY;

-- Como el login es por LDAP sin Supabase Auth, permitimos lectura/escritura
-- controlada desde el cliente anon (la lógica de PIN y rol se valida en la app y RPC).
DROP POLICY IF EXISTS "anon_all_stores" ON public.stores;
CREATE POLICY "anon_all_stores" ON public.stores FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_all_users" ON public.users;
CREATE POLICY "anon_all_users" ON public.users FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_all_kpis" ON public.kpis;
CREATE POLICY "anon_all_kpis" ON public.kpis FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_all_daily_sales" ON public.daily_sales;
CREATE POLICY "anon_all_daily_sales" ON public.daily_sales FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_all_daily_history" ON public.daily_history;
CREATE POLICY "anon_all_daily_history" ON public.daily_history FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_all_daily_history_kpi_winners" ON public.daily_history_kpi_winners;
CREATE POLICY "anon_all_daily_history_kpi_winners" ON public.daily_history_kpi_winners FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_all_daily_history_store_sales" ON public.daily_history_store_sales;
CREATE POLICY "anon_all_daily_history_store_sales" ON public.daily_history_store_sales FOR ALL USING (true) WITH CHECK (true);

-- ============================================================================
-- 8. Programación automática a las 22:00 Europe/Madrid con pg_cron
-- ============================================================================
-- Se ejecuta a las 20:00 UTC y 21:00 UTC todos los días; la función comprueba
-- si son las 22:00 en Europe/Madrid (cubre invierno UTC+1 y verano UTC+2).
-- Nota: Si pg_cron no estuviera activado en tu proyecto, actívalo en:
-- Database -> Extensions -> pg_cron
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('close-sales-day-20utc') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'close-sales-day-20utc');
    PERFORM cron.unschedule('close-sales-day-21utc') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'close-sales-day-21utc');
    PERFORM cron.schedule('close-sales-day-20utc', '0 20 * * *', 'SELECT public.cron_close_sales_day_madrid();');
    PERFORM cron.schedule('close-sales-day-21utc', '0 21 * * *', 'SELECT public.cron_close_sales_day_madrid();');
  END IF;
END $$;

# Proyecto X · Seguimiento de Ventas en Tiempo Real

Aplicación web para el seguimiento en tiempo real de ventas por KPI y por tienda, con cierre diario automático a las **22:00 (hora peninsular de España, `Europe/Madrid`)**, panel histórico y panel de administración para responsables.

---

## 1. Configurar la base de datos gratuita en Supabase

1. Crea una cuenta gratuita en [supabase.com](https://supabase.com) y pulsa **New Project**.
2. Una vez creado el proyecto, ve al menú lateral **Database → Extensions**, busca **`pg_cron`** y actívala (esto permite el cierre automático diario a las 22:00 sin tener ningún navegador abierto).
3. Ve al menú **SQL Editor → New query**, copia todo el contenido de [`supabase/schema.sql`](./supabase/schema.sql) y pulsa **Run**.
   - Esto creará todas las tablas, la tienda inicial **`Alcalá`**, los **7 KPIs iniciales** (`Pospago RS`, `Pospago EM`, `Fijo RS`, `Fijo EM`, `Renove multi`, `Renove primario`, `Energía`), el primer Responsable (**LDAP:** `Jcatalim`, **PIN:** `900749`, **Jornada:** `40h`), las suscripciones **Realtime** y el **cron diario de las 22:00**.
4. Ve a **Project Settings → API** y copia:
   - `Project URL` (`VITE_SUPABASE_URL`)
   - `anon public` key (`VITE_SUPABASE_ANON_KEY`)

---

## 2. Alojar la web gratis (Cloudflare Pages o Netlify)

### Opción A: Cloudflare Pages (recomendada — ancho de banda ilimitado gratis)
1. Sube esta carpeta `Proyecto X` a un repositorio privado o público en GitHub.
2. Entra en [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages → Create → Pages → Connect to Git**.
3. Selecciona tu repositorio y configura:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. En **Environment variables**, añade:
   - `VITE_SUPABASE_URL` = tu URL de Supabase
   - `VITE_SUPABASE_ANON_KEY` = tu clave `anon` de Supabase
5. Pulsa **Save and Deploy**. Tendrás una URL `https://tu-proyecto.pages.dev` lista para todas las tiendas.

### Opción B: Netlify
1. Conecta tu repositorio en [app.netlify.com](https://app.netlify.com).
2. Build command: `npm run build` · Publish directory: `dist`.
3. Añade las mismas variables de entorno `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.

---

## 3. Ejecución en local (opcional)

Requiere [Node.js](https://nodejs.org/) (v18 o superior):

```bash
cp .env.example .env
# Rellena .env con VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```

---

## 4. Primer acceso

Al abrir la web:
- **LDAP:** `Jcatalim`
- **PIN:** `900749`

Desde el botón **Panel Responsable** podrás dar de alta el resto de tiendas, los ~60 comerciales (con su LDAP, Nombre visible, Tienda, Jornada y Rol), y gestionar KPIs o el histórico.

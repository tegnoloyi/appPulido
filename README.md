# TecniFix 🔧

**Tu tecnología funcionando de nuevo.** App móvil para un centro de reparación de
laptops, PCs, celulares y más. Hecha con Expo (React Native) + Supabase.

## Puesta en marcha

### 1. Supabase
1. Crea un proyecto en [supabase.com](https://supabase.com).
2. **SQL Editor → New query** → pega todo `supabase/schema.sql` → **Run**.
3. **Authentication → Sign In / Providers**: desactiva *Allow new users to sign up*
   (los técnicos los da de alta el administrador, nadie se registra solo).
4. **Authentication → Users → Add user**: crea al técnico (correo + contraseña, *Auto Confirm*).
5. Edita el correo/nombre en `supabase/alta_tecnico.sql` y ejecútalo.

### 2. App
```bash
cp .env.example .env     # y pega tu URL y tu publishable key (Settings → API Keys)
npm install
npx expo start           # escanea el QR con Expo Go en tu Android
```
Para el APK de la demo: `npx eas-cli@latest build -p android --profile preview`.

### 3. Administrador (dar de alta técnicos desde la app)
1. **SQL Editor**: ejecuta `supabase/002_admin.sql` (agrega el rol y te hace admin;
   cambia el correo si no es `tecnico@tecnifix.com`). Debe mostrar tu usuario con `rol = admin`.
2. **Edge Functions → Deploy a new function → Via Editor**:
   - Nombre exacto: `tecnicos`
   - Borra el código de ejemplo y pega `supabase/functions/tecnicos/index.ts`
   - **Deploy function** (deja *Verify JWT* activado)
3. En la app: *Mi cuenta → Administrar técnicos*. También funciona en la versión web.

Con CLI (alternativa): `npx supabase login`, luego
`npx supabase functions deploy tecnicos --project-ref <project-id>`.

La secret key nunca está en la app: la usa solo la Edge Function, que antes de hacer
cualquier cosa verifica que quien llama sea un administrador activo.

## Cómo está separado técnico y cliente

| | Cliente | Técnico |
|---|---|---|
| Entrada | Botón grande "Consultar mi equipo" | Enlace discreto "Soy técnico" al pie |
| Identificación | Token del QR, o folio + últimos 4 del teléfono | Login (Supabase Auth) una vez + PIN de 4 dígitos / huella |
| Acceso a datos | Solo funciones `consultar_equipo` y `responder_presupuesto` | Tablas, protegidas con RLS (`es_tecnico()`) |
| Rutas | `/`, `/consultar`, `/ficha`, `/c/[token]`, `/faq` | `/tecnico/...` con `Stack.Protected` |

El PIN es un candado rápido de la interfaz; la seguridad real está en la base de datos
(RLS). Aunque alguien saque la llave `anon` del APK, sin sesión de técnico no puede leer
clientes ni modificar nada.

## Reglas de negocio garantizadas por la base
- **Folio único y consecutivo** por año (`TF-2026-0001`), generado de forma atómica.
- **Alta en una transacción**: cliente → equipo → historial (`crear_orden`).
- **5 estados fijos** (enum) que solo avanzan o retroceden de uno en uno; regresar exige motivo.
- Para *En mantenimiento* se exige diagnóstico; para *Listo para entrega*, servicio realizado.
- **Historial solo de inserción**: lo escriben triggers en cada guardado; nadie puede editarlo ni borrarlo.
- Si cambia el presupuesto, se vuelve a pedir la aprobación del cliente.
- Clientes no duplicados (teléfono único).

## QR sin instalar la app (versión web con EAS Hosting)
1. `npm run web:deploy`: exporta la web a `dist/` y la publica. La primera vez pide un
   subdominio (p. ej. `tecnifix` → `https://tecnifix.expo.app`). Ese nombre queda reservado para siempre.
2. Abre `https://<tu-subdominio>.expo.app/c/prueba123`. Debe cargar la app y mostrar "no se encontró", no un 404.
3. Pon esa URL en `EXPO_PUBLIC_APP_URL`, en `.env` y en EAS:
   `npx eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_APP_URL --value https://<tu-subdominio>.expo.app --visibility plaintext`
4. Vuelve a ejecutar `npm run web:deploy` y genera un APK nuevo. Desde ese momento los QR serán links
   `https://…/c/<token>` que el cliente abre con la cámara normal del teléfono.

Los QR que ya se imprimieron (`tecnifix://…`) siguen funcionando con el escáner de la app.

## Estructura
```
supabase/          schema.sql, alta_tecnico.sql, reset.sql
src/app/           pantallas (Expo Router)
  tecnico/         _layout con guardas → login, crear-pin, desbloquear, (panel)/
src/components/    UI compartida (estado, línea de tiempo, escáner, PIN, fotos)
src/lib/           supabase, api (React Query), estados, QR, WhatsApp, ticket PDF
src/providers/     AuthProvider (sesión + PIN + bloqueo automático)
```

## Comandos
`npm run typecheck` · `npx expo-doctor` · `npx expo start --web`

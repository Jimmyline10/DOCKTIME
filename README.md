# DockTime · Gestión de citas de recepción para proveedores

Plataforma B2B para que **empresas proveedoras** agenden citas de recepción en el
centro de distribución, y para que el equipo interno (administradores y operadores)
gestione la agenda, los andenes y el flujo de recepción.

**Stack:** Next.js 16 (App Router, Server Actions) · TypeScript · Tailwind CSS 4 ·
Supabase (Postgres + Auth + Storage + RLS) · Vercel · Vitest.

---

## Funcionalidades

| Módulo | Proveedor | Operador | Administrador |
|---|:-:|:-:|:-:|
| Registro de empresa (RUC, razón social, usuario responsable, correo) | ✅ | — | — |
| Recuperación de contraseña con **código enviado al correo** | ✅ | ✅ | ✅ |
| Agenda semanal: **solo ve espacios libres** y sus propias citas | ✅ | — | — |
| Agenda semanal completa (empresa, pallets, estado por espacio) | — | ✅ | ✅ |
| Solicitar cita: empresa autocompletada, placa, conductor, estibadores, pallets, categoría, facturas y guías (N° + PDF) | ✅ | ✅ (a nombre de un proveedor) | ✅ |
| Cancelar cita propia (hasta X horas antes) | ✅ | — | — |
| Flujo de recepción: Programada → En portería → En descarga → Completada / No llegó / Cancelada | — | ✅ | ✅ |
| Bloquear / desbloquear espacios (mantenimiento, inventario) | — | ✅ | ✅ |
| Trazabilidad (historial de estados con usuario y fecha) | ✅ | ✅ | ✅ |
| Directorio de proveedores, aprobación de usuarios, suspensión de empresas | — | consulta | ✅ |
| Usuarios internos y roles | — | — | ✅ |
| Configuración: espacios/andenes, horarios, categorías, reglas de negocio | — | — | ✅ |

### Privacidad entre proveedores
La regla "un proveedor no puede ver a los demás proveedores" se aplica **en la base de datos**,
no solo en la interfaz:

- RLS en todas las tablas: un proveedor solo puede leer filas de su propia empresa.
- La agenda se obtiene con la función `get_availability()`, que devuelve el **estado** de cada
  espacio (`free | taken | mine | blocked | past`) pero **nunca** la empresa que lo ocupa.
- Los PDF se guardan en un bucket privado, en la carpeta `{empresa}/…`; solo se descargan con
  URL firmada de 60 segundos tras verificar el acceso con RLS.

---

## Puesta en marcha

### 1. Supabase
1. Cree un proyecto en [supabase.com](https://supabase.com).
2. **SQL Editor** → ejecute, en orden:
   - `supabase/migrations/0001_init.sql` (tablas, RLS, funciones, bucket de storage)
   - `supabase/seed.sql` (4 espacios, 6 horarios, categorías)
3. **Authentication → URL Configuration**
   - *Site URL*: `https://SU-DOMINIO.vercel.app`
   - *Redirect URLs*: `https://SU-DOMINIO.vercel.app/auth/confirm` y `http://localhost:3000/auth/confirm`
4. **Authentication → Email Templates** (importante para el código de recuperación):
   - *Reset Password*: pegue `supabase/templates/recovery.html` (usa `{{ .Token }}` = código numérico).
   - *Confirm signup*: pegue `supabase/templates/confirmation.html`.
5. Recomendado para producción: **Authentication → SMTP** con un proveedor propio
   (Resend, SendGrid, Amazon SES…). El SMTP por defecto de Supabase tiene límites muy bajos.

### 2. Variables de entorno
Copie `.env.example` a `.env.local` y complete:

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...      # solo servidor; para crear usuarios internos desde el panel
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

### 3. Ejecutar en local

```bash
npm install
```

```bash
npm run dev
```

### 4. Crear el primer administrador
1. Regístrese en `/registro` (o cree el usuario en Supabase → Authentication → Users).
2. En el SQL Editor:

```sql
update public.profiles set role = 'admin', status = 'active' where email = 'su-correo@dominio.com';
```

A partir de ahí, el administrador crea operadores y otros administradores desde **Usuarios**.

### 5. Desplegar en Vercel
1. Importe el repositorio en Vercel (framework detectado: Next.js).
2. Cargue las 4 variables de entorno (con `NEXT_PUBLIC_SITE_URL` = dominio de producción).
3. Deploy. Actualice la *Site URL* de Supabase con el dominio final.

---

## Calidad

```bash
npm run typecheck
```

```bash
npm test
```

```bash
npm run build
```

- `src/modules/appointments/__tests__`: dominio (máquina de estados, placas, disponibilidad,
  estadísticas, fechas) y casos de uso con dobles en memoria.
- `supabase/tests`: escenario SQL de seguridad (aislamiento RLS entre empresas, doble reserva,
  escalada de privilegios, storage, transiciones de estado) ejecutable sobre PostgreSQL local.

Ver [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) para el detalle de arquitectura y principios SOLID.

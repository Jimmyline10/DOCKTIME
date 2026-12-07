# Arquitectura

## Decisión: monolito modular (no microservicios)

Para este dominio (un centro de distribución, decenas a cientos de proveedores, una base
de datos Postgres) los microservicios añadirían latencia de red, despliegues coordinados y
consistencia eventual sin beneficio real. Se eligió un **monolito modular** con límites
estrictos entre módulos:

- Un solo despliegue en Vercel (serverless, escala horizontal automática).
- Cada módulo está aislado por capas y solo se comunica por **puertos** (interfaces).
- Si un módulo necesitara escalar de forma independiente (p. ej. notificaciones, integración
  con ERP/WMS), puede extraerse a un servicio sin tocar el resto: basta con implementar
  su puerto con un adaptador HTTP/cola en lugar de Supabase.

```
┌─────────────────────────────── Vercel (Next.js 16) ───────────────────────────────┐
│  app/ (rutas, layouts)          ← presentación: Server Components + Server Actions │
│     │                                                                               │
│     ▼                                                                               │
│  shared/server/container.ts     ← Composition Root (inyección de dependencias)     │
│     │                                                                               │
│     ▼                                                                               │
│  modules/<módulo>/                                                                  │
│     domain/          entidades, reglas puras, esquemas zod   (sin dependencias)    │
│     application/     casos de uso + puertos (interfaces)     (depende de domain)   │
│     infrastructure/  adaptadores Supabase                    (implementa puertos)  │
│     presentation/    server actions + componentes React                            │
└──────────────────────────────────────┬─────────────────────────────────────────────┘
                                       │  HTTPS (PostgREST / Auth / Storage)
┌──────────────────────────────────────▼─────────────────────────────────────────────┐
│ Supabase: Postgres (RLS + RPC transaccionales) · Auth (correo/código) · Storage PDF │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

## Módulos

| Módulo | Responsabilidad |
|---|---|
| `auth` | Registro de empresa, inicio de sesión, recuperación por código, perfil, sesión y roles |
| `appointments` | Disponibilidad, reservas, estados, bloqueos, documentos |
| `catalog` | Espacios/andenes, horarios, categorías, parámetros operativos |
| `companies` | Directorio y estado de empresas proveedoras |
| `users` | Usuarios, roles, aprobación, alta de personal interno |
| `shared` | UI base, utilidades, clientes Supabase, contenedor DI, guardas de sesión |

## SOLID aplicado

- **S — Responsabilidad única.** Cada caso de uso vive en un servicio de su módulo
  (`AppointmentService`, `CatalogService`…); los mappers solo traducen filas ↔ entidades;
  los componentes de presentación no contienen reglas de negocio.
- **O — Abierto/cerrado.** La máquina de estados (`STATUS_TRANSITIONS`), el menú
  (`NAV_ITEMS`) y la traducción de errores (`errors.ts`) son tablas declarativas: agregar un
  estado, una opción de menú o un código de error no requiere modificar el código que los usa.
- **L — Sustitución de Liskov.** Cualquier implementación de `AppointmentReader`,
  `AvailabilityReader`, `DocumentStorage`, etc. es intercambiable; las pruebas usan dobles en
  memoria con el mismo contrato que los adaptadores Supabase.
- **I — Segregación de interfaces.** Lectura y escritura están separadas
  (`AppointmentReader` / `AppointmentWriter`, `CatalogReader` / `CatalogWriter`,
  `SessionReader` / `ProfileWriter`); cada consumidor depende solo de lo que usa.
- **D — Inversión de dependencias.** La capa de aplicación depende de puertos, nunca de
  Supabase. Las implementaciones concretas se conectan en un único lugar:
  `src/shared/server/container.ts`.

## Seguridad en profundidad

1. **Proxy (middleware)**: refresca la sesión y redirige a `/login` las rutas privadas.
2. **Guardas de servidor**: `requireActiveUser / requireStaff / requireAdmin` en cada página.
3. **Casos de uso**: validan rol y datos (zod) antes de llamar a infraestructura.
4. **Base de datos** (última línea, no evitable desde el cliente):
   - RLS en todas las tablas; sin `INSERT/UPDATE` directo sobre citas.
   - Funciones `SECURITY DEFINER` (`book_appointment`, `change_appointment_status`,
     `cancel_my_appointment`) que revalidan rol, estado de cuenta, reglas de horario y
     pertenencia de los archivos a la empresa.
   - Índice único parcial `(dock_id, slot_date, time_slot_id) where status <> 'cancelled'`:
     imposible la doble reserva aun con solicitudes simultáneas.
   - El rol del usuario nunca se toma de los metadatos de registro (siempre `supplier`).
   - Si alguien se registra con un RUC existente, su usuario queda **pendiente** hasta
     aprobación del administrador (evita suplantar empresas).
5. **Storage**: bucket privado solo PDF; escritura restringida a la carpeta de la empresa;
   descarga mediante URL firmada de 60 s.

## Flujo de reserva

```
Proveedor ── clic en "Libre" ──▶ Formulario (empresa autocompletada)
   │ 1. Validación en cliente
   │ 2. PDFs → Supabase Storage directo desde el navegador ({empresa}/{yyyy-mm}/{uuid}.pdf)
   │ 3. Server Action bookAppointmentAction (JSON liviano)
   ▼
AppointmentService.book  ── reglas de negocio ──▶  RPC book_appointment (transacción)
   │                                                   ├─ valida usuario/empresa activos
   │                                                   ├─ día laborable, anticipación, bloqueos
   │                                                   ├─ inserta cita + estibadores + documentos
   │                                                   └─ historial "Cita registrada"
   ▼
Si falla: se eliminan los PDF subidos (política de borrado solo para archivos huérfanos propios).
```

Los PDF se suben directo a Storage para no pasar por la función serverless (límite de
4,5 MB por request en Vercel).

## Escalabilidad

- Consultas acotadas por rango de fechas con índices `(slot_date)` y `(company_id, slot_date)`.
- La disponibilidad se calcula en una sola llamada SQL por semana.
- Stateless: cualquier instancia de Vercel atiende cualquier request.
- Próximos pasos naturales: notificaciones por correo al cambiar estado (Edge Function o cola),
  reprogramación de citas, reportes/exportación a Excel, integración con WMS/ERP por API.

/**
 * Traducción de códigos de error de la base de datos / Supabase Auth a
 * mensajes de negocio en español. Abierto a extensión: basta con agregar
 * un código al diccionario.
 */
const MESSAGES: Record<string, string> = {
  // Reservas
  SLOT_TAKEN: "Este espacio acaba de ser reservado por otro proveedor. Elija otro horario.",
  SLOT_BLOCKED: "El espacio seleccionado no está disponible.",
  SLOT_IN_PAST: "No se puede programar en un horario pasado.",
  TOO_LATE: "El horario seleccionado ya no admite reservas (anticipación mínima no cumplida).",
  TOO_FAR: "La fecha excede el horizonte máximo de reserva.",
  NON_WORKING_DAY: "El día seleccionado no es laborable.",
  INVALID_SLOT: "El horario seleccionado no es válido.",
  INVALID_DOCK: "El espacio seleccionado no es válido.",
  INVALID_PLATE: "La placa del vehículo no es válida (ej. ABC-123).",
  INVALID_DRIVER: "Ingrese el nombre completo del conductor.",
  REQUEST_NOT_EDITABLE: "La solicitud ya no se puede modificar en su estado actual.",
  REQUEST_INCOMPLETE: "Faltan datos o documentos obligatorios en la solicitud.",
  REQUEST_HAS_REJECTED_DOCS: "Reemplace los documentos rechazados antes de reenviar la solicitud.",
  REQUEST_NOT_IN_REVIEW: "La solicitud no está en revisión.",
  REQUEST_NOT_APPROVED: "La solicitud aún no está aprobada.",
  REQUEST_REQUIRED: "Para reservar un cupo primero registre una solicitud y espere la aprobación de Vega.",
  DOCS_NOT_APPROVED: "Todos los documentos deben estar aprobados para aprobar la solicitud.",
  uq_request_doc_slot: "Ese documento ya fue cargado. Elimínelo para reemplazarlo.",
  request_visitors_request_id_dni_key: "Esa persona (DNI) ya está registrada en la solicitud.",
  request_vehicles_request_id_plate_key: "Esa placa ya está registrada en la solicitud.",
  INVALID_DNI: "El DNI debe tener exactamente 8 dígitos.",
  INVALID_LICENSE: "La licencia de conducir no es válida (ej. Q45678912).",
  INVALID_PALLETS: "La cantidad de pallets debe estar entre 1 y 999.",
  INVALID_DOCUMENT_NUMBER: "Un número de factura o guía no tiene el formato de SUNAT.",
  HELPERS_REQUIRED: "Debe registrar al menos un estibador.",
  INVOICE_REQUIRED: "Debe adjuntar al menos una factura en PDF.",
  GUIDE_REQUIRED: "Debe adjuntar al menos una guía de remisión en PDF.",
  INVALID_DOCUMENT_PATH: "Uno de los documentos adjuntos no es válido.",
  INVALID_PAYLOAD: "Los datos enviados no son válidos.",
  INVALID_RANGE: "El rango de fechas no es válido.",
  // Estados
  INVALID_TRANSITION: "La cita no admite este cambio de estado.",
  CANCEL_TOO_LATE: "Ya no es posible cancelar esta cita. Comuníquese con el almacén.",
  REASON_REQUIRED: "Indique el motivo (mínimo 5 caracteres).",
  // Cuentas
  USER_NOT_ACTIVE: "Su usuario no está activo. Comuníquese con el administrador.",
  COMPANY_NOT_ACTIVE: "La empresa no está habilitada para programar citas.",
  NO_COMPANY: "Su usuario no está asociado a una empresa.",
  INVALID_NAME: "Ingrese un nombre válido.",
  FORBIDDEN: "No tiene permisos para realizar esta acción.",
  INVALID_AVATAR: "La imagen no es válida.",
  "Bucket not found": "La foto de perfil aún no está habilitada (falta aplicar la migración 0003).",
  "Could not find the function public.set_my_avatar": "La foto de perfil aún no está habilitada (falta aplicar la migración 0003).",
  NOT_FOUND: "El registro no existe o no tiene acceso a él.",
  NOT_AUTHENTICATED: "Su sesión expiró. Inicie sesión nuevamente.",
  // Supabase Auth
  "Invalid login credentials": "Correo o contraseña incorrectos.",
  "Email not confirmed": "Debe confirmar su correo antes de ingresar. Revise su bandeja de entrada.",
  "User already registered": "Ya existe una cuenta con este correo.",
  "Token has expired or is invalid": "El código es inválido o ha expirado.",
  "New password should be different from the old password.": "La nueva contraseña debe ser distinta a la anterior.",
};

export function toUserMessage(error: unknown, fallback = "Ocurrió un error inesperado. Intente nuevamente."): string {
  const raw =
    typeof error === "string"
      ? error
      : error && typeof error === "object" && "message" in error
        ? String((error as { message: unknown }).message)
        : "";
  if (!raw) return fallback;
  if (MESSAGES[raw]) return MESSAGES[raw];
  const code = Object.keys(MESSAGES).find((k) => raw.includes(k));
  if (code) return MESSAGES[code];
  if (/rate limit|too many/i.test(raw)) return "Demasiados intentos. Espere unos minutos e intente nuevamente.";
  return fallback;
}

/** Error de dominio con código estable (mapeable a mensaje). */
export class DomainError extends Error {
  constructor(public readonly code: string) {
    super(code);
    this.name = "DomainError";
  }
}

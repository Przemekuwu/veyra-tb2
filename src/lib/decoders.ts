import { destinationImage } from './destination-images';
import { REACTION_TYPES, type Category, type EntityId, type Hotel, type Page, type Payment, type Reaction, type ReviewReply, type Reservation, type ReservationSummary, type Review, type Session, type TravelPackage, type User } from './domain';

// Convierte respuestas del contrato Swagger en los modelos usados por los componentes.
// Cambia el mapeo de campos aquí si cambia la API; no omitas las validaciones de datos externos.
// El JSON entra como unknown: los tipos TypeScript no garantizan el formato recibido por red.
// Los datos obligatorios inválidos lanzan errores; los opcionales usan valores vacíos o null.
// Rechaza null y listas antes de leer propiedades de una respuesta que debe ser un objeto.
export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('La respuesta del servidor no tiene el formato esperado.');
  return value as Record<string, unknown>;
}
// Los textos obligatorios deben contener algo distinto de espacios; conserva el texto original.
function string(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error('Falta información en la respuesta del servidor.');
  return value;
}
// Un texto opcional ausente no impide mostrar el resto de la entidad.
function optionalText(value: unknown): string { return typeof value === 'string' ? value : ''; }
// Acepta solo URLs HTTPS absolutas sin credenciales; una URL inválida se omite, no rompe el catálogo.
function imageUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
// Admite IDs de texto no vacíos o números positivos que JavaScript pueda representar con precisión.
export function entityId(value: unknown): EntityId {
  if (typeof value === 'string' && value.trim()) return value;
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return value;
  throw new Error('El servidor devolvió un identificador inválido.');
}
// La API de la PC4 (MongoDB) identifica cada documento con _id; el contrato original usaba id_<entidad>.
function idOf(item: Record<string, unknown>, key: string): EntityId { return entityId(item[key] ?? item._id); }
// Las escrituras de la PC4 responden { mensaje, <entidad>: documento }; devuelve el documento envuelto.
// Solo desenvuelve si existe el texto mensaje, para no confundir un campo propio con la envoltura.
function unwrap(value: unknown, key: string): Record<string, unknown> {
  const item = object(value);
  return typeof item.mensaje === 'string' && item[key] && typeof item[key] === 'object' ? object(item[key]) : item;
}
// MongoDB guarda los estados en mayúsculas (PENDIENTE); la interfaz los compara en minúsculas.
function status(value: unknown): string { return string(value).trim().toLowerCase(); }
// La API puede serializar importes decimales como texto o como Decimal128 de MongoDB ({ $numberDecimal });
// los convierte sin aceptar NaN ni negativos.
function number(value: unknown): number {
  const raw = value && typeof value === 'object' && '$numberDecimal' in value ? (value as { $numberDecimal: unknown }).$numberDecimal : value;
  const result = typeof raw === 'string' && raw.trim() ? Number(raw) : raw;
  if (typeof result !== 'number' || !Number.isFinite(result) || result < 0) throw new Error('El servidor devolvió un valor numérico inválido.');
  return result;
}
// Añade precisión entera a la validación numérica para cupos, cantidades y paginación.
function integer(value: unknown): number {
  const result = number(value);
  if (!Number.isSafeInteger(result)) throw new Error('El servidor devolvió una cantidad inválida.');
  return result;
}
// Extrae el día de una fecha o timestamp y lo devuelve siempre en formato YYYY-MM-DD.
// La comparación de ida y vuelta rechaza fechas que JavaScript normalizaría, como el 30 de febrero.
function date(value: unknown): string {
  const result = string(value);
  const day = result.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)) || new Date(day).toISOString().slice(0, 10) !== day) throw new Error('El servidor devolvió una fecha inválida.');
  return day;
}
// Valida la lista y cada elemento; una entrada inválida rechaza la respuesta completa.
export function array<T>(value: unknown, decode: (value: unknown) => T): T[] {
  if (!Array.isArray(value)) throw new Error('No se pudo leer la lista enviada por el servidor.');
  return value.map(decode);
}
// Traduce los nombres del contrato de categorías al modelo compartido por catálogo y formularios.
export function decodeCategory(value: unknown): Category {
  const item = object(value);
  return { id: idOf(item, 'id_categoria'), name: string(item.nombre_categoria), description: optionalText(item.descripcion) };
}
// Una capacidad omitida se interpreta como 0; ubicación y nombre siguen siendo obligatorios.
export function decodeHotel(value: unknown): Hotel {
  const item = object(value);
  return { id: idOf(item, 'id_hotel'), name: string(item.nombre), location: string(item.ubicacion), capacity: integer(item.capacidad_disponible ?? 0) };
}
// El itinerario puede llegar dentro del paquete o desde su endpoint específico.
export function decodeItineraryDay(value: unknown) {
  const day = object(value);
  return { day: integer(day.dia_numero), title: string(day.titulo_actividad), description: optionalText(day.descripcion_actividad) };
}
// El backend devuelve categoría y hotel como campos planos; aquí se reconstruyen sus objetos.
// Solo crea esas relaciones cuando están presentes sus nombres; el itinerario ausente queda vacío.
export function decodePackage(value: unknown): TravelPackage {
  const item = object(value);
  // Sin imagen_url (datos de la PC4), se usa la foto referencial del destino del paquete.
  const ownImage = imageUrl(item.imagen_url);
  const fallback = ownImage ? null : destinationImage(item.ubicacion, item.titulo);
  return {
    id: idOf(item, 'id_paquete'), title: string(item.titulo), description: optionalText(item.descripcion),
    imageUrl: ownImage ?? (fallback ? imageUrl(fallback.url) : null),
    imageCredit: ownImage ? optionalText(item.imagen_credito) : fallback?.credit ?? '',
    imageSource: ownImage ? imageUrl(item.imagen_fuente) : fallback ? imageUrl(fallback.source) : null,
    imageLicenseUrl: ownImage ? imageUrl(item.imagen_licencia_url) : fallback ? imageUrl(fallback.licenseUrl) : null,
    category: item.nombre_categoria ? decodeCategory({ id_categoria: item.id_categoria ?? item.nombre_categoria, nombre_categoria: item.nombre_categoria }) : null,
    hotel: item.nombre_hotel ? decodeHotel({ id_hotel: item.id_hotel ?? item.nombre_hotel, nombre: item.nombre_hotel, ubicacion: item.ubicacion, capacidad_disponible: item.capacidad_disponible_hotel }) : null,
    startsAt: date(item.fecha_inicio), endsAt: date(item.fecha_fin),
    pricePerPassenger: number(item.precio), availableSpots: integer(item.stock_cupos),
    itinerary: array(item.itinerario ?? item.itinerarios ?? [], decodeItineraryDay),
  };
}
// Compatibiliza listas simples y respuestas { items, limit, offset, total } con un único modelo.
// Si faltan metadatos, conserva la paginación solicitada y no calcula un total ficticio.
export function decodePage<T>(value: unknown, decode: (value: unknown) => T, limit = 12, offset = 0): Page<T> {
  // Una lista sin total utiliza su longitud para decidir si puede haber otra página.
  if (Array.isArray(value)) return { items: array(value, decode), limit, offset, total: null };
  const result = object(value);
  return { items: array(result.items, decode), limit: result.limit === undefined ? limit : integer(result.limit), offset: result.offset === undefined ? offset : integer(result.offset), total: result.total === undefined ? null : integer(result.total) };
}
// Elige el rol de cliente de GET /roles (colección roles de la PC3) para registrar usuarios nuevos.
// Compara sin tildes ni mayúsculas; si no hay un rol de cliente, devuelve null y el registro no envía id_rol.
export function clientRole(value: unknown): { id: EntityId; name: string } | null {
  const roles = array(value, role => { const item = object(role); return { id: idOf(item, 'id_rol'), name: optionalText(item.nombre_rol) }; });
  const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  return roles.find(role => plain(role.name) === 'cliente') ?? roles.find(role => /cliente|usuario|viajero/.test(plain(role.name))) ?? null;
}
// Normaliza el rol del servidor para las comprobaciones de la interfaz; no concede permisos nuevos.
// Lista de GET /roles como { id, name }.
export function decodeRoles(value: unknown): { id: EntityId; name: string }[] {
  return array(value, role => { const item = object(role); return { id: idOf(item, 'id_rol'), name: optionalText(item.nombre_rol) }; });
}
// id_rol del usuario devuelto por POST /auth/login o PUT /usuarios/:id (el nombre del rol se busca en GET /roles).
export function userRoleId(value: unknown): string {
  const item = unwrap(value, 'usuario');
  return typeof item.id_rol === 'string' ? item.id_rol : '';
}
export function decodeUser(value: unknown): User {
  const item = unwrap(value, 'usuario');
   return { id: idOf(item, 'id_usuario'), name: string(item.nombre), email: string(item.email), phone: typeof item.telefono === 'string' ? item.telefono : null, role: optionalText(item.nombre_rol).trim().toLowerCase() };
}
// Las respuestas de acceso deben incluir tanto el token como una identidad de usuario válida.
export function decodeSession(value: unknown): Session {
  const item = object(value);
  return { token: string(item.token), user: decodeUser(item.usuario) };
}
// Permite leer listas resumidas sin exigir los items y pagos del detalle de una reserva.
export function decodeReservationSummary(value: unknown): ReservationSummary {
  const item = unwrap(value, 'reserva');
  const summary: ReservationSummary = { id: idOf(item, 'id_reserva'), total: number(item.total_pagar), status: status(item.estado_reserva) };
  // La PC4 guarda el cliente de la reserva; permite comprobar que pertenece al usuario de la sesión.
  if (item.id_usuario !== undefined && item.id_usuario !== null) summary.userId = entityId(item.id_usuario);
  return summary;
}
// Una confirmación de cancelación puede devolver solo el identificador y el nuevo estado.
export function decodeReservationStatus(value: unknown) {
  const item = unwrap(value, 'reserva');
  return { id: idOf(item, 'id_reserva'), status: status(item.estado_reserva) };
}
// Lee un pago registrado por el backend; no calcula importes ni transforma su estado.
// En la PC4 los pagos van embebidos en la reserva y no tienen id propio: se numeran por posición.
export function decodePayment(value: unknown, index = 0): Payment {
  const item = object(value);
  return { id: entityId(item.id_pago ?? item._id ?? index + 1), reservationId: item.id_reserva === undefined ? '' : entityId(item.id_reserva), amount: number(item.monto), method: string(item.metodo_pago), status: string(item.estado_pago) };
}
// Exige las tres señales de simulación para no presentar un pago real o ambiguo como demostración.
export function decodeDemoPayment(value: unknown): Payment {
  const item = object(value);
  if (item.simulado !== true || item.metodo_pago !== 'demo' || item.estado_pago !== 'aprobado_demo') throw new Error('El servidor no confirmó el pago de demostración. Revisa los pagos de la reserva.');
  return decodePayment(item);
}
// El detalle exige entre 1 y 100 entradas, cada una con una cantidad válida de pasajeros.
// Los datos de paquete o subtotales omitidos permanecen desconocidos, sin estimarlos en el cliente.
export function decodeReservation(value: unknown): Reservation {
  const item = unwrap(value, 'reserva');
  // La PC4 embebe los paquetes reservados en detalles; el contrato original los llamaba items.
  const items = array(item.items ?? item.detalles, value => {
    const entry = object(value);
    const passengers = integer(entry.cantidad_pasajeros);
    if (passengers < 1 || passengers > 10000) throw new Error('El servidor devolvió una cantidad de pasajeros inválida.');
    return { packageId: entityId(entry.id_paquete), passengers, package: null, title: optionalText(entry.titulo) || null, startsAt: entry.fecha_inicio ? date(entry.fecha_inicio) : null, endsAt: entry.fecha_fin ? date(entry.fecha_fin) : null, subtotal: entry.subtotal === undefined || entry.subtotal === null ? null : number(entry.subtotal) };
  });
  if (!items.length || items.length > 100) throw new Error('El servidor devolvió una reserva sin una lista válida de paquetes.');
  return {
    ...decodeReservationSummary(item), items,
    // Los pagos desconocidos nunca deben interpretarse como ausencia de pagos.
    hasPayment: Array.isArray(item.pagos) ? item.pagos.length > 0 : null,
    payments: Array.isArray(item.pagos) ? item.pagos.map((payment, index) => decodePayment(payment, index)) : [],
  };
}
// Limita la valoración a 1–5 y conserva autores desconocidos como null, sin crear identidades.
export function decodeReview(value: unknown): Review {
  const item = unwrap(value, 'resena');
  const rating = integer(item.calificacion);
  if (rating < 1 || rating > 5) throw new Error('El servidor devolvió una valoración inválida.');
  return { id: idOf(item, 'id_resena'), authorId: item.id_usuario === undefined ? null : entityId(item.id_usuario), authorName: optionalText(item.nombre_usuario) || null, rating, text: optionalText(item.comentario), reactions: decodeReactions(item.reacciones), replies: Array.isArray(item.respuestas) ? item.respuestas.flatMap(reply => { try { return [decodeReply(reply)]; } catch { return []; } }) : [] };
}
// Lee una respuesta de reseña (también la respuesta { mensaje, respuesta } de POST y PUT).
export function decodeReply(value: unknown): ReviewReply {
  const item = unwrap(value, 'respuesta');
  return { id: idOf(item, 'id_respuesta'), authorId: entityId(item.id_usuario), authorName: optionalText(item.nombre_usuario) || null, text: string(item.texto), date: typeof item.fecha === 'string' ? item.fecha : '' };
}
// Lee las reacciones de una reseña; ignora entradas con tipo desconocido o sin usuario.
export function decodeReactions(value: unknown): Reaction[] {
  const list = Array.isArray(value) ? value : value && typeof value === 'object' && Array.isArray((value as { reacciones?: unknown }).reacciones) ? (value as { reacciones: unknown[] }).reacciones : [];
  return list.flatMap(raw => {
    if (!raw || typeof raw !== 'object') return [];
    const item = raw as Record<string, unknown>;
    const type = REACTION_TYPES.find(option => option === item.tipo);
    return type && (typeof item.id_usuario === 'string' || typeof item.id_usuario === 'number') ? [{ type, userId: item.id_usuario }] : [];
  });
}

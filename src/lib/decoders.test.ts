// Pruebas del contrato de datos: formatos, precios, imágenes, permisos y pagos de demostración.
// Usan respuestas locales para comprobar el mapeo de JSON al dominio, sin consultar al backend.
import { describe, expect, test } from 'bun:test';
import { clientRole, decodeRoles, userRoleId, decodeDemoPayment, decodeItineraryDay, decodePackage, decodePage, decodeReservation, decodeReservationStatus, decodeReservationSummary, decodeReview, decodeSession, decodeUser } from './decoders';
import { canCancel, reservationPayload } from './domain';

// Los fixtures reproducen campos planos del contrato, textos decimales y valores opcionales null.
const packageResponse = {
  id_paquete: 37, id_categoria: 9, id_hotel: 43,
  titulo: 'Tour package', descripcion: null, precio: '367.50', stock_cupos: 11,
  fecha_inicio: '2027-10-02', fecha_fin: '2027-10-06',
  nombre_categoria: 'Adventure', nombre_hotel: 'Test hotel', ubicacion: 'Test city', capacidad_disponible_hotel: 21,
};
const userResponse = { id_usuario: 10, nombre: 'Test user', email: 'test@example.com', telefono: null, nombre_rol: 'Administrador' };
const summary = { id_reserva: 20, estado_reserva: 'pendiente', total_pagar: '735.00' };
const item = { id_paquete: 37, cantidad_pasajeros: 2, subtotal: '735.00' };
const payment = { id_pago: 30, id_reserva: 20, monto: '735.00', metodo_pago: 'demo', estado_pago: 'aprobado_demo' };

describe('Verified Swagger decoders', () => {
  test('reads flat package joins and decimal prices without invented image fields', () => {
    const pkg = decodePackage(packageResponse);
    expect(pkg.category?.name).toBe('Adventure');
    expect(pkg.hotel).toEqual({ id: 43, name: 'Test hotel', location: 'Test city', capacity: 21 });
    expect(pkg.pricePerPassenger).toBe(367.5);
    expect(pkg.itinerary).toEqual([]);
    expect(pkg.description).toBe('');
    expect(pkg.imageUrl).toBeNull();
    expect(pkg.imageCredit).toBe('');
    expect(pkg.imageSource).toBeNull();
    expect(pkg.imageLicenseUrl).toBeNull();
  });
  test('reads verified package image URLs and licensing metadata', () => {
    const pkg = decodePackage({ ...packageResponse, imagen_url: 'https://images.example.com/cusco.jpg',
      imagen_credito: 'Example photographer · CC BY 4.0', imagen_fuente: 'https://example.com/photo',
      imagen_licencia_url: 'https://creativecommons.org/licenses/by/4.0/' });
    expect(pkg.imageUrl).toBe('https://images.example.com/cusco.jpg');
    expect(pkg.imageCredit).toBe('Example photographer · CC BY 4.0');
    expect(pkg.imageSource).toBe('https://example.com/photo');
    expect(pkg.imageLicenseUrl).toBe('https://creativecommons.org/licenses/by/4.0/');
  });
  test('rejects unsafe image and attribution URLs without breaking the catalog', () => {
    // Cada URL insegura se omite por separado; los demás datos del paquete siguen siendo utilizables.
    for (const url of ['javascript:alert(1)', 'data:image/svg+xml,content', 'http://example.com/photo',
      'https://user:password@example.com/photo', '/relative.jpg', 'invalid', null]) {
      const pkg = decodePackage({ ...packageResponse, imagen_url: url, imagen_fuente: url, imagen_licencia_url: url });
      expect(pkg.imageUrl).toBeNull();
      expect(pkg.imageSource).toBeNull();
      expect(pkg.imageLicenseUrl).toBeNull();
    }
  });
  test('reads MongoDB packages from the PC4 API with _id and a referential destination photo', () => {
    // La PC4 identifica con _id, embebe los itinerarios y no guarda imagen_url.
    const pkg = decodePackage({ _id: '6ae52349d02bd08d021c6796', titulo: 'Luna de miel en Cusco 6D/5N', precio: 1331.9, stock_cupos: 9,
      fecha_inicio: '2026-05-01T00:00:00.000Z', fecha_fin: '2026-05-06T00:00:00.000Z', nombre_categoria: 'Romántico',
      nombre_hotel: 'Lodge Plaza Mayor Cusco', ubicacion: 'Jr. Arequipa 111, Cusco',
      itinerarios: [{ dia_numero: 1, titulo_actividad: 'Llegada', descripcion_actividad: null }] });
    expect(pkg.id).toBe('6ae52349d02bd08d021c6796');
    expect(pkg.itinerary).toHaveLength(1);
    expect(pkg.imageUrl).toContain('Plaza_de_Cusco');
    expect(pkg.imageCredit).toContain('Wikimedia Commons');
    expect(pkg.imageLicenseUrl).toMatch(/^https:\/\/creativecommons\.org\//);
  });
  test('decodes itineraries from their separate endpoint', () => {
    expect(decodeItineraryDay({ dia_numero: 1, titulo_actividad: 'Arrival', descripcion_actividad: null }))
      .toEqual({ day: 1, title: 'Arrival', description: '' });
  });
  test('normalizes the server role for existing admin UI gates', () => {
    expect(decodeUser(userResponse).role).toBe('administrador');
    expect(decodeSession({ token: 'test-token', usuario: userResponse }).user.id).toBe(10);
  });
  test('accepts summary-only reservation lists without requiring items or payments', () => {
    // El listado usa un decodificador de resumen, distinto del que exige el detalle completo.
    expect(decodePage([summary], decodeReservationSummary).items).toEqual([{ id: 20, status: 'pendiente', total: 735 }]);
  });
  test('accepts creation response and never assumes missing payments means no payments', () => {
    // Sin el campo pagos, la ausencia de pagos no está confirmada y cancelar debe quedar deshabilitado.
    const reservation = decodeReservation({ ...summary, items: [item] });
    expect(reservation.items[0].passengers).toBe(2);
    expect(reservation.items[0].subtotal).toBe(735);
    expect(reservation.hasPayment).toBeNull();
    expect(canCancel(reservation)).toBe(false);
  });
  test('reads flat item titles/dates and authorizes cancellation only from verified details', () => {
    const reservation = decodeReservation({ ...summary, items: [{ ...item, titulo: 'Tour package', fecha_inicio: '2027-10-02', fecha_fin: '2027-10-06' }], pagos: [] });
    expect(reservation.items[0].title).toBe('Tour package');
    expect(reservation.items[0].startsAt).toBe('2027-10-02');
    expect(canCancel(reservation)).toBe(true);
  });
  test('reads minimal cancellation confirmation', () => {
    expect(decodeReservationStatus({ id_reserva: 20, estado_reserva: 'cancelada' })).toEqual({ id: 20, status: 'cancelada' });
  });
  test('keeps unknown reservation subtotals unknown instead of estimating them', () => {
    // No reconstruye subtotales con precios actuales: conserva null y rechaza importes negativos.
    const { subtotal, ...withoutSubtotal } = item;
    expect(decodeReservation({ ...summary, items: [withoutSubtotal], pagos: [] }).items[0].subtotal).toBeNull();
    expect(() => decodeReservation({ ...summary, items: [{ ...item, subtotal: '-2' }], pagos: [] })).toThrow();
  });
  test('reads recorded demo payments and prevents cancellation', () => {
    const reservation = decodeReservation({ ...summary, estado_reserva: 'confirmada', items: [item], pagos: [payment] });
    expect(reservation.payments[0].amount).toBe(735);
    expect(canCancel(reservation)).toBe(false);
    expect(decodeDemoPayment({ ...payment, simulado: true }).status).toBe('aprobado_demo');
  });
  test('rejects payment responses that do not confirm a simulation', () => {
    // El indicador simulado por sí solo no basta: método y estado también deben confirmar el modo demo.
    expect(() => decodeDemoPayment(payment)).toThrow();
    expect(() => decodeDemoPayment({ ...payment, simulado: true, metodo_pago: 'card' })).toThrow();
  });
  test('uses flat public review author names and nullable comments', () => {
    expect(decodeReview({ id_resena: 1, id_usuario: 10, nombre_usuario: 'Test user', calificacion: 5, comentario: null }))
      .toEqual({ id: 1, authorId: 10, authorName: 'Test user', rating: 5, text: '', reactions: [], replies: [] });
  });
  test('reads review reactions and ignores unknown types', () => {
    const review = decodeReview({ _id: 'r1', id_usuario: 'u1', calificacion: 4, reacciones: [{ tipo: 'me_gusta', id_usuario: 'u2' }, { tipo: 'otro', id_usuario: 'u3' }] });
    expect(review.reactions).toEqual([{ type: 'me_gusta', userId: 'u2' }]);
  });
  test('reads review replies and skips invalid ones', () => {
    const review = decodeReview({ _id: 'r1', calificacion: 5, respuestas: [{ _id: 'a1', id_usuario: 'u2', nombre_usuario: 'Pietro', texto: 'Gracias', fecha: '2026-12-03T10:00:00Z' }, { _id: 'a2', id_usuario: 'u3', texto: '' }] });
    expect(review.replies).toEqual([{ id: 'a1', authorId: 'u2', authorName: 'Pietro', text: 'Gracias', date: '2026-12-03T10:00:00Z' }]);
  });
  test('rejects invalid ratings, passenger counts and money', () => {
    expect(() => decodeReview({ id_resena: 1, calificacion: 6 })).toThrow();
    expect(() => decodeReservation({ ...summary, items: [{ ...item, cantidad_pasajeros: 0 }] })).toThrow();
    expect(() => decodePackage({ ...packageResponse, precio: 'invalid' })).toThrow();
  });
  test('builds the PC4 booking body with the session user and the published price subtotal', () => {
    // El estado no se envía (el servidor asigna PENDIENTE) y se descartan campos extra.
    expect(reservationPayload('u1', [{ id_paquete: 'p1', cantidad_pasajeros: 3, precio: 1331.9, extra: 1 } as never]))
      .toEqual({ id_usuario: 'u1', items: [{ id_paquete: 'p1', cantidad_pasajeros: 3, subtotal: 3995.7 }] });
    expect(() => reservationPayload('u1', [{ id_paquete: 'p1', cantidad_pasajeros: 1, precio: Number.NaN }])).toThrow();
  });
  test('reads PC4 embedded payments without ids and the login role id', () => {
    const reservation = decodeReservation({ _id: 'r1', id_usuario: 'u1', estado_reserva: 'CONFIRMADA', total_pagar: { $numberDecimal: '10.50' }, detalles: [{ id_paquete: 'p1', cantidad_pasajeros: 1, subtotal: { $numberDecimal: '10.50' } }], pagos: [{ monto: { $numberDecimal: '10.50' }, metodo_pago: 'demo', estado_pago: 'aprobado_demo' }] });
    expect(reservation.status).toBe('confirmada');
    expect(reservation.payments).toEqual([{ id: 1, reservationId: '', amount: 10.5, method: 'demo', status: 'aprobado_demo' }]);
    expect(decodeRoles([{ _id: 'a1', nombre_rol: 'Administrador' }])).toEqual([{ id: 'a1', name: 'Administrador' }]);
    expect(userRoleId({ mensaje: 'ok', usuario: { _id: 'u1', id_rol: 'a1' } })).toBe('a1');
  });
  test('picks the client role from GET /roles for new users', () => {
    expect(clientRole([{ _id: 'a1', nombre_rol: 'Administrador' }, { _id: 'c1', nombre_rol: 'Cliente' }])).toEqual({ id: 'c1', name: 'Cliente' });
    expect(clientRole([{ _id: 'a1', nombre_rol: 'Administrador' }])).toBeNull();
  });
  test('reads PC4 write responses wrapped in { mensaje, entity }', () => {
    const oid = '6ae52349d02bd08d021c6796';
    const user = decodeUser({ mensaje: 'Usuario registrado con éxito', usuario: { _id: oid, nombre: 'Ana', email: 'ana@example.com', telefono: null, fecha_registro: '2026-11-29T00:00:00.000Z' } });
    expect(user).toEqual({ id: oid, name: 'Ana', email: 'ana@example.com', phone: null, role: '' });
    const reservation = decodeReservation({ mensaje: 'Reserva creada con éxito', reserva: { _id: 'r1', id_usuario: oid, estado_reserva: 'PENDIENTE',
      detalles: [{ id_paquete: 'p1', cantidad_pasajeros: 2, subtotal: { $numberDecimal: '2663.80' } }], pagos: [], total_pagar: { $numberDecimal: '2663.80' } } });
    expect(reservation.id).toBe('r1');
    expect(reservation.status).toBe('pendiente');
    expect(reservation.userId).toBe(oid);
    expect(reservation.total).toBe(2663.8);
    expect(reservation.items[0].subtotal).toBe(2663.8);
    expect(canCancel(reservation)).toBe(true);
    expect(decodeReservationStatus({ mensaje: 'Reserva actualizado con éxito', reserva: { _id: 'r1', estado_reserva: 'CANCELADA' } })).toEqual({ id: 'r1', status: 'cancelada' });
    expect(decodeReview({ mensaje: 'Reseña publicada con éxito', resena: { _id: 'v1', id_usuario: oid, id_paquete: 'p1', calificacion: 4, comentario: null } }).id).toBe('v1');
  });
});

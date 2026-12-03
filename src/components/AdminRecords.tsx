// TB2: gestión de los registros del backend de la PC4 desde la página de administración.
// Hoteles (editar capacidad y eliminar), usuarios (eliminar), reservas (cambiar estado y eliminar)
// y reseñas (eliminar). Reutiliza los estilos de .admin-package-list.
import { useRef, useState } from 'react';
import { apiRequest, errorMessage } from '../lib/api';
import type { Endpoint } from '../lib/api-contract';
import { array, decodeRoles, entityId, object } from '../lib/decoders';
import { useResource } from '../lib/use-resource';
import { money } from '../lib/domain';
import { Notice } from './ui';

interface Row { id: string; title: string; detail: string; status?: string; capacity?: number }
type Tab = 'hotels' | 'users' | 'reservations' | 'reviews';
const TABS: Record<Tab, { title: string; list: Endpoint; remove: Endpoint; noun: string }> = {
  hotels: { title: 'Hoteles', list: 'hotels', remove: 'hotel', noun: 'el hotel' },
  users: { title: 'Usuarios', list: 'users', remove: 'user', noun: 'el usuario' },
  reservations: { title: 'Reservas', list: 'reservations', remove: 'reservation', noun: 'la reserva' },
  reviews: { title: 'Reseñas', list: 'reviews', remove: 'deleteReview', noun: 'la reseña' },
};
export const RESERVATION_STATES = ['PENDIENTE', 'CONFIRMADA', 'CANCELADA'];

// Lee Decimal128 ({ $numberDecimal }), textos o números sin romper la lista si falta el dato.
function amount(value: unknown): number {
  const raw = value && typeof value === 'object' && '$numberDecimal' in value ? (value as { $numberDecimal: unknown }).$numberDecimal : value;
  const result = Number(raw);
  return Number.isFinite(result) ? result : 0;
}
const text = (value: unknown, fallback = '—') => (typeof value === 'string' && value.trim() ? value : fallback);
const day = (value: unknown) => (typeof value === 'string' ? value.slice(0, 10) : '');

// Decodificadores a nivel de módulo: useResource necesita referencias estables.
const decoders: Record<Tab, (value: unknown) => Row[]> = {
  hotels: value => array(value, raw => { const item = object(raw); const capacity = amount(item.capacidad_disponible); return { id: String(entityId(item._id)), title: text(item.nombre), detail: `${text(item.ubicacion)} · capacidad ${capacity}`, capacity }; }),
  users: value => array(value, raw => { const item = object(raw); return { id: String(entityId(item._id)), title: text(item.nombre), detail: `${text(item.email)}${typeof item.telefono === 'string' && item.telefono ? ` · ${item.telefono}` : ''}`, status: typeof item.id_rol === 'string' ? item.id_rol : '' }; }),
  reservations: value => array(value, raw => { const item = object(raw); return { id: String(entityId(item._id)), title: `Reserva …${String(item._id).slice(-6)} · ${text(item.nombre_usuario, 'cliente sin nombre')}`, detail: `${day(item.fecha_reserva)} · ${money(amount(item.total_pagar))} · ${Array.isArray(item.pagos) ? item.pagos.length : 0} pago(s)`, status: text(item.estado_reserva, 'PENDIENTE').toUpperCase() }; }),
  reviews: value => array(value, raw => { const item = object(raw); return { id: String(entityId(item._id)), title: `${'★'.repeat(Math.max(0, Math.min(5, amount(item.calificacion))))} · ${text(item.titulo_paquete, 'paquete')}`, detail: `${text(item.nombre_usuario, 'usuario')}: ${text(item.comentario, 'sin comentario')}` }; }),
};

export function AdminRecords({ currentUserId }: { currentUserId: string }) {
  const [tab, setTab] = useState<Tab>('hotels');
  return <section className="admin-package-manager" aria-labelledby="admin-records-title">
    <h2 id="admin-records-title">Gestionar registros</h2>
    <p>Edita y elimina los registros guardados en MongoDB. Eliminar es permanente.</p>
    <nav className="admin-tabs" aria-label="Registros">{(Object.keys(TABS) as Tab[]).map(value => <button key={value} type="button" aria-current={value === tab ? 'page' : undefined} onClick={() => setTab(value)}>{TABS[value].title}</button>)}</nav>
    <RecordList key={tab} tab={tab} currentUserId={currentUserId} />
  </section>;
}

function RecordList({ tab, currentUserId }: { tab: Tab; currentUserId: string }) {
  const config = TABS[tab];
  const resource = useResource(config.list, decoders[tab]);
  const roles = useResource('roles', decodeRoles);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const lock = useRef(false);
  const roleName = (id?: string) => roles.data?.find(role => String(role.id) === id)?.name ?? 'sin rol';

  async function run(action: () => Promise<unknown>, done: string) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(null); setMessage(null);
    try { await action(); setMessage(done); }
    catch (cause) { setError(errorMessage(cause)); }
    finally { lock.current = false; setBusy(false); resource.reload(); }
  }
  const remove = (row: Row) => {
    if (!window.confirm(`¿Eliminar ${config.noun} «${row.title}»? Esta acción no se puede deshacer.`)) return;
    void run(() => apiRequest(config.remove, () => undefined, { method: 'DELETE', params: { id: row.id } }), `Se eliminó ${config.noun} «${row.title}».`);
  };
  const setState = (row: Row, estado_reserva: string) => void run(() => apiRequest('reservation', () => undefined, { method: 'PUT', params: { id: row.id }, body: { estado_reserva } }), `La reserva quedó ${estado_reserva}.`);
  const setCapacity = (row: Row, raw: string) => {
    const capacidad_disponible = Number(raw);
    if (!Number.isSafeInteger(capacidad_disponible) || capacidad_disponible < 0) { setError('La capacidad debe ser un entero mayor o igual a 0.'); return; }
    if (capacidad_disponible === row.capacity) return;
    void run(() => apiRequest('hotel', () => undefined, { method: 'PUT', params: { id: row.id }, body: { capacidad_disponible } }), `Capacidad de «${row.title}» actualizada.`);
  };

  if (resource.error && !resource.data) return <Notice title={`No pudimos cargar ${config.title.toLowerCase()}`} error retry={resource.reload}>{resource.error}</Notice>;
  const rows = resource.data ?? [];
  return <>
    {message && <p className="feedback-success" role="status">{message}</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {resource.loading && <p role="status">Cargando {config.title.toLowerCase()}…</p>}
    {!resource.loading && rows.length === 0 && <p>No hay registros.</p>}
    <ul className="admin-package-list" aria-busy={resource.loading}>
      {rows.map(row => <li key={row.id}>
        <div><strong>{row.title}</strong><p>{row.detail}{tab === 'users' ? ` · ${roleName(row.status)}` : ''}</p></div>
        <div className="button-row">
          {tab === 'reservations' && <select aria-label={`Estado de ${row.title}`} value={row.status} disabled={busy} onChange={event => setState(row, event.target.value)}>{[...new Set([...RESERVATION_STATES, row.status ?? ''])].filter(Boolean).map(state => <option key={state} value={state}>{state}</option>)}</select>}
          {tab === 'hotels' && <input aria-label={`Capacidad de ${row.title}`} type="number" min={0} step={1} defaultValue={row.capacity} disabled={busy} style={{ width: '6rem' }} onBlur={event => setCapacity(row, event.target.value)} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />}
          {tab === 'users' && row.id === currentUserId ? <span>Tu cuenta</span> : <button className="button button-danger" type="button" disabled={busy} aria-label={`Eliminar ${row.title}`} onClick={() => remove(row)}>Eliminar</button>}
        </div>
      </li>)}
    </ul>
  </>;
}

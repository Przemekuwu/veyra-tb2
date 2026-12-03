// TB2: panel de administración con los 5 CRUD de la API de la PC4 (los mismos probados con Postman):
// paquetes, hoteles, usuarios, reservas y reseñas. Cada pestaña muestra INSERT (POST), SELECT (GET lista
// y GET por id), UPDATE (PUT) y DELETE con la ruta usada, y el mensaje que responde el servidor.
// Estilos: .crud-* en styles.css.
import { useRef, useState, type FormEvent } from 'react';
import {
  BedIcon, CalendarCheckIcon, CaretDownIcon, CodeIcon, EyeIcon, PencilSimpleIcon,
  PlusIcon, StarIcon, SuitcaseIcon, TrashIcon, UsersIcon, type Icon,
} from '@phosphor-icons/react';
import { apiRequest, errorMessage } from '../lib/api';
import type { Endpoint } from '../lib/api-contract';
import { money } from '../lib/domain';
import { useResource } from '../lib/use-resource';
import { Notice } from './ui';

type Raw = Record<string, unknown>;
type Values = Record<string, string>;
interface Option { value: string; label: string }
interface Refs { categories: Raw[]; hotels: Raw[]; users: Raw[]; packages: Raw[]; roles: Raw[] }
interface Field {
  name: string; label: string;
  type: 'text' | 'email' | 'password' | 'number' | 'date' | 'textarea' | 'select';
  required?: boolean; integer?: boolean; help?: string;
  options?: (refs: Refs) => Option[];
}
interface Entity {
  title: string; singular: string; collection: string; route: string;
  icon: Icon;
  list: Endpoint; item: Endpoint; create: Endpoint;
  fields: Field[];
  row: (raw: Raw, refs: Refs) => { title: string; detail: string };
  toForm: (raw: Raw) => Values;
  toBody: (values: Values, creating: boolean, refs: Refs) => Raw;
}

// ---- Lectura de documentos de MongoDB serializados en JSON ----
const decimal = (value: unknown) => {
  const raw = value && typeof value === 'object' && '$numberDecimal' in value ? (value as { $numberDecimal: unknown }).$numberDecimal : value;
  const result = Number(raw);
  return Number.isFinite(result) ? result : 0;
};
const str = (value: unknown, fallback = '') => (typeof value === 'string' ? value : typeof value === 'number' ? String(value) : fallback);
const day = (value: unknown) => str(value).slice(0, 10);
const id = (raw: Raw) => str(raw._id);
const nameOf = (list: Raw[], key: string, value: unknown) => str(list.find(item => id(item) === str(value))?.[key], '—');
const optionsOf = (list: Raw[], label: (item: Raw) => string): Option[] => list.map(item => ({ value: id(item), label: label(item) }));

// ---- Conversión del formulario al cuerpo JSON que espera la API ----
const text = (values: Values, key: string) => (values[key] ?? '').trim();
const optional = (values: Values, key: string) => text(values, key) || null;
function integer(values: Values, key: string, label: string, min = 0) {
  const value = Number(text(values, key));
  if (!Number.isSafeInteger(value) || value < min) throw new Error(`«${label}» debe ser un entero mayor o igual a ${min}.`);
  return value;
}
function amount(values: Values, key: string, label: string) {
  const value = Number(text(values, key));
  if (!Number.isFinite(value) || value < 0) throw new Error(`«${label}» debe ser un número mayor o igual a 0.`);
  return value;
}
// Itinerario embebido: una línea por día con el formato «Título | descripción».
function itinerary(values: Values) {
  return text(values, 'itinerarios').split('\n').map(line => line.trim()).filter(Boolean).map((line, index) => {
    const [titulo, ...resto] = line.split('|');
    return { dia_numero: index + 1, titulo_actividad: titulo.trim(), descripcion_actividad: resto.join('|').trim() || null };
  });
}
const ESTADOS = ['PENDIENTE', 'CONFIRMADA', 'CANCELADA'];

const ENTITIES: Record<string, Entity> = {
  paquetes: {
    title: 'Paquetes', singular: 'paquete', collection: 'paquetes_turisticos', route: '/api/paquetes',
    icon: SuitcaseIcon,
    list: 'packages', item: 'package', create: 'createPackage',
    fields: [
      { name: 'titulo', label: 'Título', type: 'text', required: true },
      { name: 'id_categoria', label: 'Categoría', type: 'select', required: true, options: refs => optionsOf(refs.categories, item => str(item.nombre_categoria)) },
      { name: 'id_hotel', label: 'Hotel', type: 'select', required: true, options: refs => optionsOf(refs.hotels, item => `${str(item.nombre)} · ${str(item.ubicacion)}`) },
      { name: 'precio', label: 'Precio por pasajero', type: 'number', required: true },
      { name: 'stock_cupos', label: 'Cupos', type: 'number', integer: true, required: true },
      { name: 'fecha_inicio', label: 'Fecha de inicio', type: 'date', required: true },
      { name: 'fecha_fin', label: 'Fecha de fin', type: 'date', required: true },
      { name: 'descripcion', label: 'Descripción (opcional)', type: 'textarea' },
      { name: 'itinerarios', label: 'Itinerario (opcional)', type: 'textarea', help: 'Una línea por día: «Título | descripción». El orden define el número de día.' },
    ],
    row: raw => ({ title: str(raw.titulo, 'Sin título'), detail: `${str(raw.nombre_categoria, 'sin categoría')} · ${str(raw.nombre_hotel, 'sin hotel')} · ${money(decimal(raw.precio))} · ${decimal(raw.stock_cupos)} cupos · ${day(raw.fecha_inicio)} → ${day(raw.fecha_fin)}` }),
    toForm: raw => ({
      titulo: str(raw.titulo), id_categoria: str(raw.id_categoria), id_hotel: str(raw.id_hotel), precio: String(decimal(raw.precio)), stock_cupos: String(decimal(raw.stock_cupos)),
      fecha_inicio: day(raw.fecha_inicio), fecha_fin: day(raw.fecha_fin), descripcion: str(raw.descripcion),
      itinerarios: (Array.isArray(raw.itinerarios) ? raw.itinerarios as Raw[] : []).slice().sort((a, b) => decimal(a.dia_numero) - decimal(b.dia_numero)).map(dia => [str(dia.titulo_actividad), str(dia.descripcion_actividad)].filter(Boolean).join(' | ')).join('\n'),
    }),
    toBody: values => {
      const body = { titulo: text(values, 'titulo'), id_categoria: text(values, 'id_categoria'), id_hotel: text(values, 'id_hotel'), precio: amount(values, 'precio', 'Precio'), stock_cupos: integer(values, 'stock_cupos', 'Cupos'), fecha_inicio: text(values, 'fecha_inicio'), fecha_fin: text(values, 'fecha_fin'), descripcion: optional(values, 'descripcion'), itinerarios: itinerary(values) };
      if (body.fecha_fin < body.fecha_inicio) throw new Error('La fecha de fin no puede ser anterior a la de inicio.');
      return body;
    },
  },
  hoteles: {
    title: 'Hoteles', singular: 'hotel', collection: 'hoteles', route: '/api/hoteles',
    icon: BedIcon,
    list: 'hotels', item: 'hotel', create: 'createHotel',
    fields: [
      { name: 'nombre', label: 'Nombre', type: 'text', required: true },
      { name: 'ubicacion', label: 'Ubicación', type: 'text', required: true },
      { name: 'capacidad_disponible', label: 'Capacidad disponible', type: 'number', integer: true, required: true },
    ],
    row: raw => ({ title: str(raw.nombre, 'Sin nombre'), detail: `${str(raw.ubicacion)} · capacidad ${decimal(raw.capacidad_disponible)}` }),
    toForm: raw => ({ nombre: str(raw.nombre), ubicacion: str(raw.ubicacion), capacidad_disponible: String(decimal(raw.capacidad_disponible)) }),
    toBody: values => ({ nombre: text(values, 'nombre'), ubicacion: text(values, 'ubicacion'), capacidad_disponible: integer(values, 'capacidad_disponible', 'Capacidad') }),
  },
  usuarios: {
    title: 'Usuarios', singular: 'usuario', collection: 'usuarios', route: '/api/usuarios',
    icon: UsersIcon,
    list: 'users', item: 'user', create: 'register',
    fields: [
      { name: 'nombre', label: 'Nombre', type: 'text', required: true },
      { name: 'email', label: 'Correo', type: 'email', required: true },
      { name: 'password', label: 'Contraseña', type: 'password', help: 'Obligatoria al crear. Al editar, déjala vacía para no cambiarla. El servidor la guarda cifrada.' },
      { name: 'telefono', label: 'Teléfono (opcional)', type: 'text' },
      { name: 'id_rol', label: 'Rol', type: 'select', required: true, options: refs => optionsOf(refs.roles, item => str(item.nombre_rol)) },
    ],
    row: (raw, refs) => ({ title: str(raw.nombre, 'Sin nombre'), detail: `${str(raw.email)}${str(raw.telefono) ? ` · ${str(raw.telefono)}` : ''} · ${nameOf(refs.roles, 'nombre_rol', raw.id_rol)}` }),
    toForm: raw => ({ nombre: str(raw.nombre), email: str(raw.email), password: '', telefono: str(raw.telefono), id_rol: str(raw.id_rol) }),
    toBody: (values, creating) => {
      const password = values.password ?? '';
      if (creating && password.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.');
      if (!creating && password && password.length < 8) throw new Error('La nueva contraseña debe tener al menos 8 caracteres.');
      return { nombre: text(values, 'nombre'), email: text(values, 'email'), telefono: optional(values, 'telefono'), id_rol: text(values, 'id_rol'), ...(password ? { password } : {}) };
    },
  },
  reservas: {
    title: 'Reservas', singular: 'reserva', collection: 'reservas', route: '/api/reservas',
    icon: CalendarCheckIcon,
    list: 'reservations', item: 'reservation', create: 'reserve',
    fields: [
      { name: 'id_usuario', label: 'Cliente', type: 'select', required: true, options: refs => optionsOf(refs.users, item => `${str(item.nombre)} · ${str(item.email)}`) },
      { name: 'id_paquete', label: 'Paquete', type: 'select', required: true, options: refs => optionsOf(refs.packages, item => `${str(item.titulo)} · ${money(decimal(item.precio))}`) },
      { name: 'cantidad_pasajeros', label: 'Pasajeros', type: 'number', integer: true, required: true },
      { name: 'estado_reserva', label: 'Estado', type: 'select', required: true, options: () => ESTADOS.map(value => ({ value, label: value })) },
    ],
    row: raw => ({ title: `Reserva …${id(raw).slice(-6)} · ${str(raw.nombre_usuario, 'cliente sin nombre')}`, detail: `${str(raw.estado_reserva)} · ${money(decimal(raw.total_pagar))} · ${Array.isArray(raw.detalles) ? raw.detalles.length : 0} paquete(s) · ${Array.isArray(raw.pagos) ? raw.pagos.length : 0} pago(s) · ${day(raw.fecha_reserva)}` }),
    toForm: raw => {
      const detalle = (Array.isArray(raw.detalles) ? raw.detalles[0] : undefined) as Raw | undefined;
      return { id_usuario: str(raw.id_usuario), id_paquete: str(detalle?.id_paquete), cantidad_pasajeros: String(decimal(detalle?.cantidad_pasajeros) || 1), estado_reserva: str(raw.estado_reserva, 'PENDIENTE') };
    },
    // El subtotal sale del precio publicado del paquete; el servidor suma total_pagar.
    toBody: (values, _creating, refs) => {
      const pkg = refs.packages.find(item => id(item) === text(values, 'id_paquete'));
      if (!pkg) throw new Error('Selecciona un paquete existente.');
      const cantidad_pasajeros = integer(values, 'cantidad_pasajeros', 'Pasajeros', 1);
      return { id_usuario: text(values, 'id_usuario'), estado_reserva: text(values, 'estado_reserva'), items: [{ id_paquete: id(pkg), cantidad_pasajeros, subtotal: Math.round(decimal(pkg.precio) * cantidad_pasajeros * 100) / 100 }] };
    },
  },
  resenas: {
    title: 'Reseñas', singular: 'reseña', collection: 'resenas', route: '/api/resenas',
    icon: StarIcon,
    list: 'reviews', item: 'editReview', create: 'createReview',
    fields: [
      { name: 'id_usuario', label: 'Autor', type: 'select', required: true, options: refs => optionsOf(refs.users, item => `${str(item.nombre)} · ${str(item.email)}`) },
      { name: 'id_paquete', label: 'Paquete', type: 'select', required: true, options: refs => optionsOf(refs.packages, item => str(item.titulo)) },
      { name: 'calificacion', label: 'Calificación (1 a 5)', type: 'number', integer: true, required: true },
      { name: 'comentario', label: 'Comentario (opcional)', type: 'textarea' },
    ],
    row: raw => ({ title: `${'★'.repeat(Math.min(5, Math.max(0, decimal(raw.calificacion))))} · ${str(raw.titulo_paquete, 'paquete')}`, detail: `${str(raw.nombre_usuario, 'usuario')}: ${str(raw.comentario) || 'sin comentario'}` }),
    toForm: raw => ({ id_usuario: str(raw.id_usuario), id_paquete: str(raw.id_paquete), calificacion: String(decimal(raw.calificacion)), comentario: str(raw.comentario) }),
    toBody: values => {
      const calificacion = integer(values, 'calificacion', 'Calificación', 1);
      if (calificacion > 5) throw new Error('La calificación debe estar entre 1 y 5.');
      return { id_usuario: text(values, 'id_usuario'), id_paquete: text(values, 'id_paquete'), calificacion, comentario: optional(values, 'comentario') };
    },
  },
};
type EntityKey = keyof typeof ENTITIES;

// Decodificador estable para listas: conserva los documentos tal como los devuelve la API.
const rawList = (value: unknown): Raw[] => (Array.isArray(value) ? value.filter((item): item is Raw => Boolean(item) && typeof item === 'object') : []);
const passthrough = (value: unknown) => value;
const messageOf = (value: unknown, fallback: string) => (value && typeof value === 'object' && typeof (value as Raw).mensaje === 'string' ? (value as Raw).mensaje as string : fallback);

export function AdminCrud({ currentUserId }: { currentUserId: string }) {
  const [tab, setTab] = useState<EntityKey>('paquetes');
  return <>
    <nav className="crud-tabs" aria-label="CRUD">
      {Object.entries(ENTITIES).map(([key, { title, icon: SectionIcon }]) => (
        <button key={key} type="button" aria-current={key === tab ? 'true' : undefined} onClick={() => setTab(key)}>
          <SectionIcon size={19} aria-hidden="true" />
          {title}
        </button>
      ))}
    </nav>
    <CrudPanel key={tab} entity={ENTITIES[tab]} currentUserId={currentUserId} />
  </>;
}

function CrudPanel({ entity, currentUserId }: { entity: Entity; currentUserId: string }) {
  const list = useResource(entity.list, rawList);
  const categories = useResource('categories', rawList);
  const hotels = useResource('hotels', rawList);
  const users = useResource('users', rawList);
  const packages = useResource('packages', rawList);
  const roles = useResource('roles', rawList);
  const refs: Refs = { categories: categories.data ?? [], hotels: hotels.data ?? [], users: users.data ?? [], packages: packages.data ?? [], roles: roles.data ?? [] };
  // mode: null = cerrado, 'new' = INSERT, id = UPDATE de ese documento.
  const [mode, setMode] = useState<string | null>(null);
  const [initial, setInitial] = useState<Values>({});
  const [viewing, setViewing] = useState<{ id: string; json: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [log, setLog] = useState<string | null>(null);
  const lock = useRef(false);
  const form = useRef<HTMLFormElement>(null);

  async function run<T>(action: () => Promise<T>): Promise<T | undefined> {
    if (lock.current) return undefined;
    lock.current = true; setBusy(true); setError(null);
    try { return await action(); }
    catch (cause) { setError(errorMessage(cause)); return undefined; }
    finally { lock.current = false; setBusy(false); }
  }
  // SELECT por id: GET {ruta}/{id}. Se usa para «Ver» y para cargar el documento completo antes de editarlo.
  const getOne = (docId: string) => apiRequest(entity.item, passthrough, { params: { id: docId } }) as Promise<Raw>;
  const view = (docId: string) => run(async () => {
    if (viewing?.id === docId) { setViewing(null); return; }
    const doc = await getOne(docId);
    setViewing({ id: docId, json: JSON.stringify(doc, null, 2) });
    setLog(`GET ${entity.route}/${docId} → 200 OK`);
  });
  const edit = (docId: string) => run(async () => {
    const doc = await getOne(docId);
    setInitial(entity.toForm(doc)); setMode(docId); setViewing(null);
    requestAnimationFrame(() => form.current?.scrollIntoView({ block: 'start' }));
  });
  const create = () => {
    setInitial({}); setMode('new'); setError(null);
    requestAnimationFrame(() => form.current?.scrollIntoView({ block: 'start' }));
  };
  const remove = (docId: string, label: string) => {
    if (docId === currentUserId && entity.list === 'users') return;
    if (!window.confirm(`¿Eliminar ${entity.singular} «${label}»? Esta acción no se puede deshacer.`)) return;
    void run(async () => {
      const result = await apiRequest(entity.item, passthrough, { method: 'DELETE', params: { id: docId } });
      setLog(`DELETE ${entity.route}/${docId} → ${messageOf(result, 'eliminado')}`);
      if (mode === docId) setMode(null);
      list.reload();
    });
  };
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const values: Values = Object.fromEntries(entity.fields.map(field => [field.name, String(data.get(field.name) ?? '')]));
    const creating = mode === 'new';
    await run(async () => {
      for (const field of entity.fields) if (field.required && !text(values, field.name)) throw new Error(`Completa «${field.label}».`);
      const body = entity.toBody(values, creating, refs);
      const result = creating
        ? await apiRequest(entity.create, passthrough, { method: 'POST', body })
        : await apiRequest(entity.item, passthrough, { method: 'PUT', params: { id: mode! }, body });
      setLog(creating ? `POST ${entity.route} → 201 ${messageOf(result, 'creado')}` : `PUT ${entity.route}/${mode} → ${messageOf(result, 'actualizado')}`);
      setMode(null); list.reload();
      if (entity.list === 'packages' || entity.list === 'hotels' || entity.list === 'users') { packages.reload(); hotels.reload(); users.reload(); }
    });
  }

  const rows = list.data ?? [];
  const ViewIcon = entity.icon;
  return <section className="crud-panel" aria-labelledby="crud-title">
    <header className="crud-header">
      <div className="crud-heading">
        <span className="crud-heading-icon"><ViewIcon size={24} aria-hidden="true" /></span>
        <div>
          <h2 id="crud-title">{entity.title}</h2>
          {list.data && <p>{rows.length.toLocaleString('es')} {rows.length === 1 ? 'registro' : 'registros'}</p>}
        </div>
      </div>
      <button className="button crud-create" type="button" disabled={busy} onClick={create}><PlusIcon size={18} aria-hidden="true" /> Nuevo {entity.singular}</button>
    </header>
    <details className="crud-api">
      <summary><CodeIcon size={18} aria-hidden="true" /> Rutas de la API <CaretDownIcon className="crud-api-caret" size={14} aria-hidden="true" /></summary>
      <p>Colección <code>{entity.collection}</code> en <code>veyra_db</code></p>
      <ul className="crud-routes">
        <li><b>INSERT</b> POST {entity.route}</li>
        <li><b>SELECT</b> GET {entity.route} · GET {entity.route}/:id</li>
        <li><b>UPDATE</b> PUT {entity.route}/:id</li>
        <li><b>DELETE</b> DELETE {entity.route}/:id</li>
      </ul>
    </details>
    {log && <p className="crud-log feedback-success" role="status">{log}</p>}
    {!mode && error && <p className="form-error" role="alert">{error}</p>}
    {mode && <form ref={form} className="crud-form" onSubmit={submit} key={mode} aria-busy={busy}>
      <h3>{mode === 'new' ? `INSERT · nuevo ${entity.singular}` : `UPDATE · editar ${entity.singular} …${mode.slice(-6)}`}</h3>
      <div className="crud-fields">{entity.fields.map(field => <label key={field.name} className={field.type === 'textarea' ? 'crud-wide' : undefined}>{field.label}
        {field.type === 'select' ? <select name={field.name} defaultValue={initial[field.name] ?? ''} required={field.required} disabled={busy}><option value="">Selecciona…</option>{field.options?.(refs).map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
          : field.type === 'textarea' ? <textarea name={field.name} rows={field.name === 'itinerarios' ? 4 : 3} defaultValue={initial[field.name] ?? ''} disabled={busy} />
          : <input name={field.name} type={field.type} defaultValue={initial[field.name] ?? ''} required={field.required || (field.name === 'password' && mode === 'new')} disabled={busy} step={field.type === 'number' ? field.integer ? 1 : 'any' : undefined} min={field.type === 'number' ? 0 : undefined} autoComplete={field.type === 'password' ? 'new-password' : 'off'} />}
        {field.help && <span className="field-help">{field.help}</span>}</label>)}</div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="button-row"><button className="button" disabled={busy}>{busy ? 'Enviando…' : mode === 'new' ? 'Crear (POST)' : 'Guardar cambios (PUT)'}</button><button className="text-button" type="button" disabled={busy} onClick={() => { setMode(null); setError(null); }}>Cancelar</button></div>
    </form>}
    {list.error && !list.data ? <Notice title={`No pudimos cargar ${entity.title.toLowerCase()}`} error retry={list.reload}>{list.error}</Notice>
      : list.loading && !list.data ? <p role="status">Cargando {entity.title.toLowerCase()}…</p>
      : rows.length === 0 ? <p className="crud-empty">Aún no hay registros en esta colección.</p>
      : <ul className="crud-list" aria-label={entity.title} aria-busy={list.loading}>{rows.map(raw => {
        const docId = id(raw);
        const { title, detail } = entity.row(raw, refs);
        const self = entity.list === 'users' && docId === currentUserId;
        const expanded = viewing?.id === docId;
        return <li key={docId}>
          <div className="crud-row">
            <div className="crud-record">
              <strong dir="auto">{title}</strong>
              {self && <span className="crud-self">Tu cuenta</span>}
              <p dir="auto">{detail}</p>
              <small>_id {docId}</small>
            </div>
            <div className="crud-actions">
              <button className="text-button" type="button" disabled={busy} aria-expanded={expanded} onClick={() => view(docId)}>
                <EyeIcon size={16} aria-hidden="true" /> {expanded ? 'Ocultar' : 'Ver'}
              </button>
              <button className="text-button" type="button" disabled={busy} onClick={() => edit(docId)}>
                <PencilSimpleIcon size={16} aria-hidden="true" /> Editar
              </button>
              {!self && <button className="text-button crud-delete" type="button" disabled={busy} onClick={() => remove(docId, title)}>
                <TrashIcon size={16} aria-hidden="true" /> Eliminar
              </button>}
            </div>
          </div>
          {expanded && <pre className="crud-json" tabIndex={0} role="region" aria-label={`Detalle de ${title}`}>{viewing.json}</pre>}
        </li>;
      })}</ul>}
  </section>;
}

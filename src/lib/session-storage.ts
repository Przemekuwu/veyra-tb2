// Guarda durante esta pestaña el usuario registrado (id, nombre, correo, teléfono y rol); nunca la contraseña.
// La API de la PC4 no emite tokens ni ofrece /auth/me: la sesión es local al navegador y sessionStorage
// permite conservarla al recargar, limitada a la vida de la pestaña.
// El sufijo v2 distingue este formato del anterior, que guardaba solo un token.
import type { User } from './domain';

export const SESSION_USER_KEY = 'veyra.session.user.v2';
// Solo exige las operaciones utilizadas: las pruebas pueden inyectar un almacenamiento en memoria.
type UserStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

// Valida la forma del valor guardado; un dato corrupto o manipulado se descarta sin romper la aplicación.
export function readSessionUser(storage?: UserStorage): User | null {
  try {
    const raw = (storage ?? globalThis.window?.sessionStorage)?.getItem(SESSION_USER_KEY);
    if (typeof raw !== 'string' || !raw.trim() || raw.length > 8192) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return null;
    const user = value as Record<string, unknown>;
    const validId = (typeof user.id === 'string' && user.id.trim()) || (typeof user.id === 'number' && Number.isSafeInteger(user.id) && user.id > 0);
    if (!validId || typeof user.name !== 'string' || !user.name.trim() || typeof user.email !== 'string' || !user.email.trim()) return null;
    return { id: user.id as User['id'], name: user.name, email: user.email, phone: typeof user.phone === 'string' ? user.phone : null, role: typeof user.role === 'string' ? user.role : '' };
  } catch { return null; }
}
// null elimina la clave al cerrar sesión; solo se guardan los campos del modelo User.
export function writeSessionUser(user: User | null, storage?: UserStorage): void {
  try {
    const target = storage ?? globalThis.window?.sessionStorage;
    if (user) target?.setItem(SESSION_USER_KEY, JSON.stringify({ id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role }));
    else target?.removeItem(SESSION_USER_KEY);
  } catch { /* Si el almacenamiento está bloqueado, la sesión puede continuar en memoria. */ }
}

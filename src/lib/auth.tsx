// Estado compartido de la sesión; App envuelve las páginas con este proveedor.
// TB2: la API de la PC4 no tiene autenticación (ni tokens ni /auth/me). La sesión guarda el usuario
// creado con POST /usuarios en esta pestaña y se restaura desde sessionStorage al recargar.
// No es una autenticación verificada por el servidor: solo identifica al usuario en las peticiones.
import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Session } from './domain';
import { readSessionUser, writeSessionUser } from './session-storage';

// Se conservan los campos expired/restoring/restoreError para no cambiar a los consumidores existentes.
interface AuthState { session: Session | null; setSession: (session: Session | null) => void; expired: boolean; restoring: boolean; restoreError: string | null; retryRestore: () => void }
const AuthContext = createContext<AuthState | null>(null);

// token queda vacío: api.ts no envía Authorization cuando no hay token.
function restore(): Session | null {
  const user = readSessionUser();
  return user ? { token: '', user } : null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, updateSession] = useState<Session | null>(restore);
  // Se utiliza al registrarse, al actualizar el perfil y al cerrar sesión.
  function setSession(value: Session | null) {
    writeSessionUser(value?.user ?? null);
    updateSession(value);
  }
  return <AuthContext value={{ session, setSession, expired: false, restoring: false, restoreError: null, retryRestore: () => updateSession(restore()) }}>{children}</AuthContext>;
}
// Permite que los componentes consulten la misma sesión sin duplicar su estado.
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('AuthProvider is required.');
  return context;
}

// Página administrativa. Ruta en main.tsx: "admin". Usa estilos compartidos de página y formulario.
// Los estilos del encabezado y del panel están en .admin-page y .crud-* en styles.css.
// La interfaz comprueba el rol; el servidor debe autorizar también cada operación.
import { Link } from 'react-router-dom';
import { LockKeyIcon } from '@phosphor-icons/react';
import { useAuth } from '../lib/auth';
import { Notice } from '../components/ui';
import { AdminCrud } from '../components/AdminCrud';

export default function Admin() {
  const { session } = useAuth();
  return <div className="page-container admin-page">
    <header className="admin-heading">
      <span className="eyebrow">VEYRA / ÁREA PRIVADA</span>
      <h1>Administración.</h1>
      <p>Gestiona el catálogo, los viajeros y la actividad de Veyra.</p>
    </header>
    {session?.user.role !== 'administrador'
      ? <Notice title="Acceso restringido"><LockKeyIcon aria-hidden="true" /> Esta sección requiere una cuenta con el rol de administrador otorgado por el servidor. {session ? 'Tu cuenta no tiene acceso.' : <Link to="/ingresar">Inicia sesión con una cuenta autorizada.</Link>}</Notice>
      : <AdminCrud currentUserId={String(session.user.id)} />}
  </div>;
}

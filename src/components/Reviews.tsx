// Sección de reseñas del detalle de paquete. Estilos: .reviews-section, .review-list y .review-form.
// Cambia aquí las tarjetas y el formulario; las estrellas y avatares están en ReviewRating.tsx.
import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { StarIcon, PencilSimpleIcon } from '@phosphor-icons/react';
import { useAuth } from '../lib/auth';
import { apiRequest, errorMessage, hasCapability } from '../lib/api';
import { array, decodeReactions, decodeReply, decodeReview, object } from '../lib/decoders';
import { useResource } from '../lib/use-resource';
import { REACTION_TYPES, type Reaction, type ReactionType, type Review, type ReviewReply } from '../lib/domain';
import type { Session } from '../lib/domain';
import { Notice } from './ui';
import { RatingStars, StarRating, TravelerAvatar } from './ReviewRating';

const REACTIONS: Record<ReactionType, { emoji: string; label: string }> = {
  me_gusta: { emoji: '👍', label: 'Me gusta' },
  me_encanta: { emoji: '❤️', label: 'Me encanta' },
  me_divierte: { emoji: '😂', label: 'Me divierte' },
  me_asombra: { emoji: '😮', label: 'Me asombra' },
};

// TB2: botones de reacción de una reseña. POST /resenas/:id/reacciones alterna la reacción del usuario.
function ReviewReactions({ review, userId }: { review: Review; userId: string | null }) {
  const [reactions, setReactions] = useState<Reaction[]>(review.reactions);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mine = userId ? reactions.find(item => String(item.userId) === userId)?.type : undefined;
  async function react(tipo: ReactionType) {
    if (!userId || busy) return;
    setBusy(true); setError(null);
    try { setReactions(await apiRequest('react', decodeReactions, { method: 'POST', params: { id: String(review.id) }, body: { id_usuario: userId, tipo } })); }
    catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }
  if (!hasCapability('react')) return null;
  return <div className="review-reactions" role="group" aria-label="Reacciones">
    {REACTION_TYPES.map(type => {
      const count = reactions.filter(item => item.type === type).length;
      return <button key={type} type="button" className={mine === type ? 'reaction active' : 'reaction'} aria-pressed={mine === type} disabled={busy || !userId} title={userId ? REACTIONS[type].label : 'Inicia sesión para reaccionar'} aria-label={`${REACTIONS[type].label}: ${count}`} onClick={() => react(type)}><span aria-hidden="true">{REACTIONS[type].emoji}</span>{count > 0 && <small>{count}</small>}</button>;
    })}
    {error && <span className="form-error" role="alert">{error}</span>}
  </div>;
}

// TB2: respuestas a una reseña. Cualquier usuario con sesión responde; el autor edita o borra la suya
// y el administrador puede borrar cualquiera. Las respuestas no tienen calificación.
function ReviewReplies({ review, session }: { review: Review; session: Session | null }) {
  const [replies, setReplies] = useState<ReviewReply[]>(review.replies);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ReviewReply | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const userId = session ? String(session.user.id) : null;
  const admin = session?.user.role === 'administrador';
  if (!hasCapability('reply')) return null;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId || busy) return;
    const field = event.currentTarget.elements.namedItem('texto') as HTMLTextAreaElement;
    const texto = field.value.trim();
    if (!texto) { setError('Escribe tu respuesta.'); return; }
    setBusy(true); setError(null);
    try {
      if (editing) {
        const updated = await apiRequest('replyItem', decodeReply, { method: 'PUT', params: { id: String(editing.id) }, body: { texto } });
        setReplies(list => list.map(item => item.id === editing.id ? { ...updated, authorName: item.authorName } : item));
        setEditing(null);
      } else {
        const created = await apiRequest('reply', decodeReply, { method: 'POST', params: { id: String(review.id) }, body: { id_usuario: userId, texto } });
        setReplies(list => [...list, created]);
      }
      field.value = ''; setOpen(false);
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }
  async function remove(reply: ReviewReply) {
    if (busy || !window.confirm('¿Eliminar esta respuesta?')) return;
    setBusy(true); setError(null);
    try { await apiRequest('replyItem', () => undefined, { method: 'DELETE', params: { id: String(reply.id) } }); setReplies(list => list.filter(item => item.id !== reply.id)); }
    catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }
  const formOpen = open || editing !== null;
  return <div className="review-replies">
    {replies.length > 0 && <ul>{replies.map(reply => {
      const mine = userId !== null && String(reply.authorId) === userId;
      return <li key={reply.id}><TravelerAvatar name={reply.authorName} id={reply.authorId} /><div><p className="reply-meta"><strong dir="auto">{reply.authorName ?? 'Usuario'}</strong>{String(reply.authorId) === String(review.authorId) && <span className="reply-badge">Autor de la reseña</span>}{reply.date && <time dateTime={reply.date}>{new Date(reply.date).toLocaleDateString('es')}</time>}</p><p dir="auto">{reply.text}</p>
        {(mine || admin) && <div className="review-actions">{mine && <button className="text-button" type="button" disabled={busy} onClick={() => { setEditing(reply); setOpen(false); setError(null); }}>Editar</button>}<button className="text-button" type="button" disabled={busy} onClick={() => remove(reply)}>Eliminar</button></div>}</div></li>;
    })}</ul>}
    {!session ? null : formOpen ? <form className="reply-form" onSubmit={submit} key={editing ? String(editing.id) : 'new'}><label>{editing ? 'Editar tu respuesta' : `Responder a ${review.authorName ?? 'esta reseña'}`}<textarea name="texto" rows={2} maxLength={1000} defaultValue={editing?.text ?? ''} disabled={busy} placeholder="Escribe un comentario…" /></label>{error && <p className="form-error" role="alert">{error}</p>}<div className="button-row"><button className="button" disabled={busy}>{busy ? 'Enviando…' : editing ? 'Guardar' : 'Responder'}</button><button className="text-button" type="button" disabled={busy} onClick={() => { setOpen(false); setEditing(null); setError(null); }}>Cancelar</button></div></form>
      : <button className="text-button reply-toggle" type="button" onClick={() => setOpen(true)}>Responder{replies.length ? ` · ${replies.length} ${replies.length === 1 ? 'respuesta' : 'respuestas'}` : ''}</button>}
    {!formOpen && error && <p className="form-error" role="alert">{error}</p>}
  </div>;
}

export function Reviews({ packageId }: { packageId: string }) {
  const { session } = useAuth();
  // GET /resenas de la PC4 devuelve todas las reseñas; se conservan solo las de este paquete.
  const decodeReviews = useMemo(() => (value: unknown) => array(value, item => item).filter(item => String(object(item).id_paquete ?? '') === packageId).map(decodeReview), [packageId]);
  const reviews = useResource('reviews', decodeReviews, '', undefined, { packageId });
  const [editing, setEditing] = useState<Review | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Review | null>(null);
  const [formVersion, setFormVersion] = useState(0);
  const lock = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  // Crea o actualiza la reseña del usuario; valida la valoración antes de enviarla.
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || lock.current) return;
    if (editing && editing.authorId !== session.user.id) return;
    const data = new FormData(event.currentTarget);
    const comentario = String(data.get('comentario') ?? '').trim();
    const calificacion = Number(data.get('calificacion'));
    if (!Number.isInteger(calificacion) || calificacion < 1 || calificacion > 5) { setError('Selecciona una valoración entre 1 y 5. El comentario es opcional.'); return; }
    lock.current = true; setBusy(true); setError(null); setSuccess(false);
    try {
      // PC4: POST /resenas recibe el autor y el paquete; PUT /resenas/:id solo cambia valoración y comentario.
      const body = editing ? { calificacion, comentario } : { id_usuario: session.user.id, id_paquete: packageId, calificacion, comentario };
      await apiRequest(editing ? 'editReview' : 'createReview', decodeReview, { method: editing ? 'PUT' : 'POST', params: editing ? { id: String(editing.id) } : {}, body });
      form.current?.reset(); setEditing(null); setFormVersion(value => value + 1); setSuccess(true); reviews.reload();
    } catch (error) { setError(errorMessage(error)); }
    finally { lock.current = false; setBusy(false); }
  }
  // El autor o un administrador pueden solicitar la eliminación; el servidor decide el permiso final.
  async function removeReview() {
    if (!session || !deleting || lock.current) return;
    if (session.user.id !== deleting.authorId && session.user.role !== 'administrador') return;
    lock.current = true; setBusy(true); setError(null); setSuccess(false);
    try {
      await apiRequest('deleteReview', () => undefined, { method: 'DELETE', params: { id: String(deleting.id) } });
      if (editing?.id === deleting.id) setEditing(null);
      setDeleting(null); reviews.reload();
    } catch (error) { setError(errorMessage(error)); }
    finally { lock.current = false; setBusy(false); }
  }
  const average = reviews.data?.length ? reviews.data.reduce((sum, item) => sum + item.rating, 0) / reviews.data.length : null;
  return <section className="reviews-section"><div className="section-row"><div><span className="eyebrow">EXPERIENCIAS COMPARTIDAS</span><h2>Historias de otros viajeros.</h2><p className="reviews-intro">Cada viaje se vive de una manera. Estas son sus impresiones.</p></div>{average !== null && <div className="review-score"><strong>{average.toLocaleString('es', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}<small> / 5</small></strong><RatingStars rating={average} /><span>{reviews.data!.length} {reviews.data!.length === 1 ? 'reseña visible' : 'reseñas visibles'}</span></div>}</div>
    {reviews.loading ? <p role="status">Cargando reseñas…</p> : reviews.error ? <Notice title="No pudimos cargar las reseñas" error retry={reviews.reload}>{reviews.error}</Notice> : !reviews.connected ? <p className="muted">Las reseñas estarán disponibles cuando se conecte el servicio.</p> : reviews.data?.length ? <div className="review-list">{reviews.data.map(review => <article key={review.id}><div className="review-header"><TravelerAvatar name={review.authorName} id={review.authorId} /><div className="review-author"><strong dir="auto">{review.authorName ?? 'Nombre no disponible'}</strong><RatingStars rating={review.rating} /></div><span className="review-score-number">{review.rating}<small> / 5</small></span></div>{review.text ? <p dir="auto">{review.text}</p> : <p className="muted">El viajero compartió su valoración sin comentario.</p>}<ReviewReactions key={`${review.id}-${review.reactions.length}`} review={review} userId={session ? String(session.user.id) : null} /><div className="review-actions">{session?.user.id === review.authorId && hasCapability('editReview') && <button className="text-button" disabled={busy} onClick={() => { setEditing(review); setError(null); setSuccess(false); form.current?.scrollIntoView({ block: 'center' }); }}>Editar mi reseña <PencilSimpleIcon aria-hidden="true" /></button>}{session && (session.user.id === review.authorId || session.user.role === 'administrador') && hasCapability('deleteReview') && <button className="text-button" disabled={busy} onClick={() => { setDeleting(review); setError(null); }}>Eliminar reseña</button>}</div><ReviewReplies key={`${review.id}-${review.replies.length}`} review={review} session={session} /></article>)}</div> : <div className="review-empty"><StarIcon size={30} aria-hidden="true" /><div><h3>La primera historia puede ser la tuya.</h3><p>Todavía no hay reseñas de este paquete. Comparte tu impresión.</p></div></div>}
    {deleting && <div className="cancellation"><h3>¿Eliminar esta reseña?</h3><p>Esta acción no se puede deshacer.</p><div className="button-row"><button className="button button-danger" disabled={busy} onClick={removeReview}>{busy ? 'Eliminando…' : 'Sí, eliminar reseña'}</button><button className="text-button" disabled={busy} onClick={() => setDeleting(null)}>Mantener reseña</button></div>{error && <p className="form-error" role="alert">{error}</p>}</div>}
    {!session ? <p><Link className="inline-link" to={`/ingresar?next=${encodeURIComponent(`/paquetes/${packageId}`)}`}>Inicia sesión</Link> para compartir tu experiencia, reaccionar y responder a las reseñas. No necesitas una compra previa.</p> : hasCapability(editing ? 'editReview' : 'createReview') && <form className="review-form" onSubmit={submit} ref={form} key={editing?.id ?? `new-${formVersion}`} aria-busy={busy}><div className="review-form-heading"><TravelerAvatar name={session.user.name} id={session.user.id} /><div><h3>{editing ? 'Edita tu experiencia' : 'Comparte tu experiencia'}</h3><p>Publicas como <strong>{session.user.name}</strong>.</p></div></div><StarRating initialValue={editing?.rating ?? 0} disabled={busy} /><label>Comentario (opcional)<textarea name="comentario" rows={4} defaultValue={editing?.text ?? ''} disabled={busy} placeholder="¿Qué te gustaría que supiera otro viajero?" /></label>{error && <p className="form-error" role="alert">{error}</p>}{success && <p className="feedback-success" role="status">Tu reseña se guardó correctamente.</p>}<div className="button-row"><button className="button" disabled={busy}>{busy ? 'Guardando…' : editing ? 'Guardar cambios' : 'Publicar reseña'}</button>{editing && <button type="button" className="text-button" disabled={busy} onClick={() => { setEditing(null); setError(null); }}>Cancelar edición</button>}</div></form>}
  </section>;
}

'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ArrowLeft, CalendarDays, Camera, Clock3, Heart, ImagePlus, LoaderCircle, MapPin, Plus, Trash2, Upload, X, ExternalLink, ListChecks } from 'lucide-react';

type EventRow = {
  id: string; title: string; description: string | null; starts_at: string; ends_at: string | null;
  all_day: boolean; created_by: string; location: string | null; packing_list: string[] | null;
  photo_path: string | null; photo_url?: string | null; gallery_photos?: string[] | null; gallery_photo_urls?: { path: string; url: string }[]; activities?: EventActivity[] | null; itinerary?: ItineraryItem[] | null; budget_items?: BudgetItem[] | null;
};
type ItineraryItem = { id: string; date: string; time: string; title: string; location: string; notes: string };
type EventActivity = { id: string; title: string; done: boolean; done_by?: string | null; done_at?: string | null };
type BudgetItem = { id: string; title: string; category: string; amount: number; paid_by: string | null };
type Member = { id: string; display_name: string; avatar_emoji: string };
const MAX_PHOTO_SIZE = 8 * 1024 * 1024;
const MAX_EVENT_GALLERY_PHOTOS = 30;

function localDateTime(value: string) {
  return new Date(value).toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' });
}
function dateInputValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function FamilyCalendarPage() {
  const router = useRouter();
  const photoRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [familyId, setFamilyId] = useState('');
  const [memberId, setMemberId] = useState('');
  const [isParent, setIsParent] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [activityActors, setActivityActors] = useState<Record<string, string>>({});
  const [itinerary, setItinerary] = useState<ItineraryItem[]>([]);
  const [budgetItems, setBudgetItems] = useState<BudgetItem[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [packingText, setPackingText] = useState('');
  const [activityText, setActivityText] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [startsAt, setStartsAt] = useState(dateInputValue(new Date(Date.now() + 60 * 60 * 1000)));
  const [endsAt, setEndsAt] = useState('');
  const [allDay, setAllDay] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);
  const [view, setView] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    const db = createClient();
    const { data: auth, error: authError } = await db.auth.getUser();
    if (authError || !auth.user) { router.replace('/familia'); return; }
    const { data: own, error: ownError } = await db.from('family_members')
      .select('id,family_id,role').eq('auth_user_id', auth.user.id).eq('is_active', true).limit(1).maybeSingle();
    if (ownError || !own) { setError(ownError?.message || 'No encontramos tu perfil familiar.'); setLoading(false); return; }
    setFamilyId(own.family_id); setMemberId(own.id); setIsParent(own.role === 'parent');
    const [eventsResult, membersResult] = await Promise.all([
      db.from('calendar_events').select('id,title,description,starts_at,ends_at,all_day,created_by,location,packing_list,photo_path,gallery_photos,activities,itinerary,budget_items')
        .eq('family_id', own.family_id).order('starts_at', { ascending: true }),
      db.from('family_members').select('id,display_name,avatar_emoji')
        .eq('family_id', own.family_id).eq('is_active', true).order('created_at', { ascending: true })
    ]);
    if (eventsResult.error || membersResult.error) {
      setError(eventsResult.error?.message || membersResult.error?.message || 'No pudimos cargar el calendario.');
      setLoading(false); return;
    }
    const rows = (eventsResult.data || []) as EventRow[];
    const withUrls = await Promise.all(rows.map(async event => {
      const [cover, gallery] = await Promise.all([
        event.photo_path ? db.storage.from('family-memories').createSignedUrl(event.photo_path, 60 * 60) : Promise.resolve({ data: null }),
        Promise.all((event.gallery_photos || []).map(async path => {
          const { data } = await db.storage.from('family-memories').createSignedUrl(path, 60 * 60);
          return data?.signedUrl ? { path, url: data.signedUrl } : null;
        }))
      ]);
      return { ...event, photo_url: cover.data?.signedUrl || null, gallery_photo_urls: gallery.filter(item => item !== null) as { path: string; url: string }[] };
    }));
    setEvents(withUrls); setMembers((membersResult.data || []) as Member[]); setLoading(false);
  }, [router]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!photo) { setPhotoPreview(''); return; }
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  function choosePhoto(file?: File) {
    setError('');
    if (!file) { setPhoto(null); return; }
    if (!file.type.startsWith('image/')) { setError('Selecciona un archivo de imagen.'); return; }
    if (file.size > MAX_PHOTO_SIZE) { setError('La fotografía debe pesar máximo 8 MB.'); return; }
    setPhoto(file);
  }

  function startEditing(event: EventRow) {
    setEditingEventId(event.id);
    setTitle(event.title); setDescription(event.description || '');
    setLocation(event.location || ''); setPackingText((event.packing_list || []).join('\n'));
    setActivityText((event.activities || []).map(item => item.title).join('\n'));
    setItinerary(event.itinerary || []); setBudgetItems(event.budget_items || []);
    setStartsAt(dateInputValue(new Date(event.starts_at)));
    setEndsAt(event.ends_at ? dateInputValue(new Date(event.ends_at)) : '');
    setAllDay(event.all_day); setPhoto(null); setRemoveExistingPhoto(false);
    if (photoRef.current) photoRef.current.value = '';
    setError(''); setNotice(''); setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetEventForm() {
    setEditingEventId(null); setTitle(''); setDescription(''); setLocation('');
    setPackingText(''); setActivityText(''); setItinerary([]); setBudgetItems([]); setStartsAt(dateInputValue(new Date(Date.now() + 60 * 60 * 1000)));
    setEndsAt(''); setAllDay(false); setPhoto(null); setRemoveExistingPhoto(false);
    if (photoRef.current) photoRef.current.value = '';
  }

  async function addEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !startsAt || saving) return;
    if (endsAt && new Date(endsAt).getTime() < new Date(startsAt).getTime()) {
      setError('La fecha de finalización no puede ser anterior al inicio.'); return;
    }
    setSaving(true); setError(''); setNotice('');
    const db = createClient();
    const currentEvent = editingEventId ? events.find(item => item.id === editingEventId) : null;
    let photoPath: string | null = currentEvent?.photo_path || null;
    if (photo) {
      const extension = photo.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      photoPath = familyId + '/calendar/' + crypto.randomUUID() + '.' + extension;
      const { error: uploadError } = await db.storage.from('family-memories').upload(photoPath, photo, { contentType: photo.type, upsert: false });
      if (uploadError) { setError(uploadError.message); setSaving(false); return; }
    }
    const packingList = packingText.split('\n').map(item => item.trim()).filter(Boolean).slice(0, 40);
    const previousActivities = currentEvent?.activities || [];
    const activities = activityText.split('\n').map(item => item.trim()).filter(Boolean).slice(0, 40).map(activityTitle => {
      const previous = previousActivities.find(item => item.title.trim().toLocaleLowerCase() === activityTitle.toLocaleLowerCase());
      return previous ? { ...previous, title: activityTitle } : { id: crypto.randomUUID(), title: activityTitle, done: false, done_by: null, done_at: null };
    });
    if (removeExistingPhoto && !photo) photoPath = null;
    const payload = {
      family_id: familyId, created_by: memberId, title: title.trim(),
      description: description.trim() || null, location: location.trim() || null,
      packing_list: packingList, activities, itinerary, budget_items: budgetItems.map(item => ({ ...item, amount: Number(item.amount) || 0 })), photo_path: photoPath,
      starts_at: new Date(startsAt).toISOString(),
      ends_at: endsAt ? new Date(endsAt).toISOString() : null, all_day: allDay
    };
    const result = editingEventId
      ? await db.from('calendar_events').update(payload).eq('id', editingEventId).eq('family_id', familyId)
      : await db.from('calendar_events').insert(payload);
    if (result.error) {
      if (photo && photoPath) await db.storage.from('family-memories').remove([photoPath]);
      setError(result.error.message); setSaving(false); return;
    }
    if (currentEvent?.photo_path && currentEvent.photo_path !== photoPath) {
      await db.storage.from('family-memories').remove([currentEvent.photo_path]);
    }
    resetEventForm();
    setShowForm(false); setNotice(editingEventId ? '¡Evento actualizado correctamente!' : '¡Evento agregado al calendario familiar!'); setSaving(false); await load();
  }

  async function toggleActivity(event: EventRow, activityId: string) {
    if (saving) return;
    const activity = (event.activities || []).find(item => item.id === activityId);
    if (!activity) return;
    const selectedMemberId = activityActors[activityId] || activity.done_by || memberId;
    if (!selectedMemberId) return;
    setSaving(true); setError(''); setNotice('');
    const nextDone = !activity.done;
    const { error: updateError } = await createClient().rpc('set_calendar_activity_status', {
      p_event_id: event.id,
      p_activity_id: activityId,
      p_done: nextDone,
      p_member_id: selectedMemberId
    });
    if (updateError) {
      setError(updateError.message);
    } else {
      const updated = (event.activities || []).map(item => item.id === activityId
        ? { ...item, done: nextDone, done_by: nextDone ? selectedMemberId : null, done_at: nextDone ? new Date().toISOString() : null }
        : item);
      setEvents(prev => prev.map(item => item.id === event.id ? { ...item, activities: updated } : item));
      setNotice(nextDone ? '¡Actividad marcada como realizada!' : 'La actividad volvió a quedar pendiente.');
    }
    setSaving(false);
  }

  async function uploadEventGallery(event: EventRow, files: FileList | null) {
    if (!files?.length || !isParent || saving) return;
    const selected = Array.from(files);
    const current = event.gallery_photos || [];
    if (current.length + selected.length > MAX_EVENT_GALLERY_PHOTOS) { setError('Cada evento puede tener máximo 30 fotografías.'); return; }
    if (selected.some(file => !file.type.startsWith('image/') || file.size > MAX_PHOTO_SIZE)) { setError('Cada archivo debe ser una imagen de máximo 8 MB.'); return; }
    setSaving(true); setError(''); setNotice('');
    const db = createClient(); const uploaded: string[] = [];
    for (const file of selected) {
      const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      const path = familyId + '/calendar-gallery/' + event.id + '/' + crypto.randomUUID() + '.' + ext;
      const { error: uploadError } = await db.storage.from('family-memories').upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) { if (uploaded.length) await db.storage.from('family-memories').remove(uploaded); setError(uploadError.message); setSaving(false); return; }
      uploaded.push(path);
    }
    const nextPaths = [...current, ...uploaded];
    const { error: updateError } = await db.from('calendar_events').update({ gallery_photos: nextPaths }).eq('id', event.id).eq('family_id', familyId);
    if (updateError) { await db.storage.from('family-memories').remove(uploaded); setError(updateError.message); setSaving(false); return; }
    const signed = await Promise.all(nextPaths.map(async path => { const { data } = await db.storage.from('family-memories').createSignedUrl(path, 60 * 60); return data?.signedUrl ? { path, url: data.signedUrl } : null; }));
    setEvents(prev => prev.map(item => item.id === event.id ? { ...item, gallery_photos: nextPaths, gallery_photo_urls: signed.filter(item => item !== null) as { path: string; url: string }[] } : item));
    setNotice(uploaded.length + ' fotografía(s) agregada(s) a la galería de ' + event.title + '!'); setSaving(false);
  }

  async function removeGalleryPhoto(event: EventRow, path: string) {
    if (!isParent || saving || !window.confirm('¿Quieres quitar esta fotografía de la galería del evento?')) return;
    setSaving(true); setError(''); setNotice('');
    const nextPaths = (event.gallery_photos || []).filter(item => item !== path); const db = createClient();
    const { error: updateError } = await db.from('calendar_events').update({ gallery_photos: nextPaths }).eq('id', event.id).eq('family_id', familyId);
    if (updateError) { setError(updateError.message); setSaving(false); return; }
    await db.storage.from('family-memories').remove([path]);
    setEvents(prev => prev.map(item => item.id === event.id ? { ...item, gallery_photos: nextPaths, gallery_photo_urls: (item.gallery_photo_urls || []).filter(photo => photo.path !== path) } : item));
    setNotice('Fotografía retirada de la galería.'); setSaving(false);
  }

  async function deleteEvent(event: EventRow) {
    if (!isParent || saving) return;
    if (!window.confirm('¿Quieres eliminar este evento del calendario familiar?')) return;
    setSaving(true); setError(''); setNotice('');
    const db = createClient();
    const { error: deleteError } = await db.from('calendar_events').delete().eq('id', event.id).eq('family_id', familyId);
    if (deleteError) setError(deleteError.message);
    else {
      if (event.photo_path) await db.storage.from('family-memories').remove([event.photo_path]);
      if (event.gallery_photos?.length) await db.storage.from('family-memories').remove(event.gallery_photos);
      setEvents(prev => prev.filter(item => item.id !== event.id)); setNotice('Evento eliminado del calendario.');
    }
    setSaving(false);
  }

  const visibleEvents = useMemo(() => {
    const now = Date.now();
    return events.filter(event => {
      const eventTime = new Date(event.starts_at).getTime();
      if (view === 'upcoming') return eventTime >= now;
      if (view === 'past') return eventTime < now;
      return true;
    });
  }, [events, view]);

  if (loading) return <main className="grid min-h-screen place-items-center bg-[#fff9f0] p-6"><div className="flex items-center gap-3 rounded-2xl bg-white px-6 py-5 shadow-soft"><LoaderCircle className="animate-spin text-emerald-700"/><span className="font-semibold">Preparando el calendario familiar…</span></div></main>;

  return (
    <main className="min-h-screen bg-[#fff9f0] px-4 py-6 text-[#263238] sm:px-8 sm:py-9">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/familia/panel" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-emerald-800 shadow-sm"><ArrowLeft size={16}/> Volver a mi familia</Link>
          <span className="inline-flex items-center gap-2 text-sm font-black"><Heart size={16} fill="currentColor" className="text-[#ff8066]"/> JUNTOS</span>
        </header>

        <section className="mt-7 rounded-[2rem] bg-[#DDF4E7] p-6 shadow-soft sm:p-9">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 text-xs font-bold text-emerald-800"><CalendarDays size={14}/> Fechas para vivir juntos</span>
          <h1 className="mt-4 text-3xl font-black sm:text-4xl">Calendario familiar</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-700 sm:text-base">Cumpleaños, paseos, celebraciones, actividades y todos esos planes que merecen un espacio en nuestra historia.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <div className="rounded-2xl bg-white/85 px-4 py-3"><p className="text-2xl font-black">{events.length}</p><p className="text-xs font-semibold text-slate-500">Eventos guardados</p></div>
            <div className="rounded-2xl bg-white/85 px-4 py-3"><p className="text-2xl font-black">{events.filter(e => new Date(e.starts_at).getTime() >= Date.now()).length}</p><p className="text-xs font-semibold text-slate-500">Próximos eventos</p></div>
          </div>
        </section>

        <div className="mt-6 space-y-3">
          {error && <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
          {notice && <p role="status" className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}
        </div>

        <section className="mt-8">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div><p className="text-xs font-black uppercase tracking-[.16em] text-[#ff8066]">Nuestros planes</p><h2 className="mt-1 text-2xl font-black sm:text-3xl">Momentos en el calendario</h2><p className="mt-1 text-sm text-slate-500">Todos pueden participar y marcar quién realizó cada actividad; el adulto organiza los planes.</p></div>
            {isParent && <button onClick={() => { setShowForm(v => !v); setError(''); setNotice(''); }} className="inline-flex items-center gap-2 rounded-full bg-[#263238] px-5 py-3 text-sm font-bold text-white"><Plus size={17}/>{showForm ? 'Cerrar' : 'Agregar evento'}</button>}
          </div>

          {showForm && isParent && <form onSubmit={addEvent} className="mb-6 rounded-3xl bg-white p-5 shadow-soft sm:p-7">
            <h3 className="text-lg font-black">{editingEventId ? 'Editar evento familiar' : 'Organizar un nuevo momento'}</h3>
            <label className="mt-4 block text-sm font-bold">Nombre del evento<input required maxLength={100} value={title} onChange={e => setTitle(e.target.value)} placeholder="Ej. Vacaciones en Tolú y Coveñas" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-emerald-600"/></label>
            <label className="mt-4 block text-sm font-bold">Descripción (opcional)<textarea maxLength={600} rows={3} value={description} onChange={e => setDescription(e.target.value)} placeholder="Detalles, planes y notas para la familia…" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-emerald-600"/></label>
            <label className="mt-4 block text-sm font-bold">Ubicación o destino (opcional)<span className="mt-1 block font-normal text-slate-500">Puedes escribir el destino, una dirección o el nombre del lugar.</span><input maxLength={250} value={location} onChange={e => setLocation(e.target.value)} placeholder="Ej. Tolú y Coveñas, Sucre" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-emerald-600"/></label>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-bold">Fecha y hora de inicio<input required type="datetime-local" value={startsAt} onChange={e => setStartsAt(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 font-normal"/></label>
              <label className="block text-sm font-bold">Fecha y hora de finalización (opcional)<input type="datetime-local" min={startsAt} value={endsAt} onChange={e => setEndsAt(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 font-normal"/></label>
            </div>
            <label className="mt-4 flex items-center gap-3 text-sm font-semibold"><input type="checkbox" checked={allDay} onChange={e => setAllDay(e.target.checked)} className="h-4 w-4 accent-emerald-700"/> Es un evento de todo el día</label>
            <label className="mt-5 block text-sm font-bold"><span className="inline-flex items-center gap-2"><ListChecks size={17}/> Lista de cosas por llevar</span><span className="mt-1 block font-normal text-slate-500">Escribe un elemento por línea. Por ejemplo: bloqueador, toallas, documentos…</span><textarea rows={4} maxLength={2500} value={packingText} onChange={e => setPackingText(e.target.value)} placeholder={'Bloqueador solar\nToallas y ropa de playa\nDocumentos\nAgua y meriendas'} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-emerald-600"/></label>
            <label className="mt-5 block text-sm font-bold"><span className="inline-flex items-center gap-2"><ListChecks size={17}/> Actividades que queremos hacer</span><span className="mt-1 block font-normal text-slate-500">Escribe una actividad por línea. Después podrán marcar cada una como realizada.</span><textarea rows={4} maxLength={2500} value={activityText} onChange={e => setActivityText(e.target.value)} placeholder={"Visitar el Golfo de Morrosquillo\nConocer el archipiélago de San Bernardo\nDisfrutar un día de playa"} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-emerald-600"/></label>
            <div className="mt-6 rounded-2xl border border-emerald-100 bg-[#F3FBF6] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><h4 className="text-base font-black">🗺️ Itinerario por día</h4><p className="mt-1 text-xs text-slate-500">Organiza qué harán, a qué hora y dónde.</p></div><button type="button" onClick={() => setItinerary(prev => [...prev, { id: crypto.randomUUID(), date: startsAt ? startsAt.slice(0,10) : new Date().toISOString().slice(0,10), time: "09:00", title: "", location: "", notes: "" }])} className="inline-flex items-center gap-2 rounded-full bg-emerald-800 px-4 py-2 text-xs font-bold text-white"><Plus size={14}/> Agregar actividad</button></div>
              {itinerary.length === 0 ? <p className="mt-4 rounded-xl bg-white p-4 text-sm text-slate-500">Aún no hay actividades en el itinerario. Agrega la primera para organizar el viaje día por día.</p> : <div className="mt-4 space-y-3">{itinerary.map((item,index) => <div key={item.id} className="rounded-xl bg-white p-4"><div className="mb-3 flex items-center justify-between"><p className="text-xs font-black uppercase tracking-wide text-emerald-800">Plan {index+1}</p><button type="button" onClick={() => setItinerary(prev => prev.filter(row => row.id !== item.id))} className="rounded-full px-3 py-1 text-xs font-bold text-red-600 hover:bg-red-50">Quitar</button></div>
                <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-bold">Día<input type="date" required value={item.date} onChange={e => setItinerary(prev => prev.map(row => row.id === item.id ? { ...row, date: e.target.value } : row))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal"/></label><label className="text-xs font-bold">Hora<input type="time" value={item.time} onChange={e => setItinerary(prev => prev.map(row => row.id === item.id ? { ...row, time: e.target.value } : row))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal"/></label></div>
                <label className="mt-3 block text-xs font-bold">Actividad<input required maxLength={140} value={item.title} onChange={e => setItinerary(prev => prev.map(row => row.id === item.id ? { ...row, title: e.target.value } : row))} placeholder="Ej. Visitar el archipiélago de San Bernardo" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal"/></label>
                <label className="mt-3 block text-xs font-bold">Lugar<input maxLength={180} value={item.location} onChange={e => setItinerary(prev => prev.map(row => row.id === item.id ? { ...row, location: e.target.value } : row))} placeholder="Ej. Muelle de Tolú" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal"/></label>
                <label className="mt-3 block text-xs font-bold">Notas (opcional)<textarea rows={2} maxLength={400} value={item.notes} onChange={e => setItinerary(prev => prev.map(row => row.id === item.id ? { ...row, notes: e.target.value } : row))} placeholder="Reservas, recomendaciones, qué llevar…" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal"/></label>
              </div>)}</div>}
            </div>
            <div className="mt-6 rounded-2xl border border-amber-200 bg-[#FFFAEA] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h4 className="text-base font-black">💰 Presupuesto del viaje</h4><p className="mt-1 text-xs text-slate-500">Registra gastos estimados o reales y quién los pagó.</p></div>
                <button type="button" onClick={() => setBudgetItems(prev => [...prev, { id: crypto.randomUUID(), title: "", category: "Alimentación", amount: 0, paid_by: memberId || null }])} className="inline-flex items-center gap-2 rounded-full bg-amber-700 px-4 py-2 text-xs font-bold text-white"><Plus size={14}/> Agregar gasto</button>
              </div>
              {budgetItems.length === 0 ? <p className="mt-4 rounded-xl bg-white p-4 text-sm text-slate-500">Aún no hay gastos registrados. Agrega transporte, hospedaje, alimentación o actividades.</p> : <>
                <div className="mt-4 grid gap-2 sm:grid-cols-3">
                  <div className="rounded-xl bg-white p-3"><p className="text-xs text-slate-500">Total planeado / registrado</p><p className="text-xl font-black text-amber-800">{budgetItems.reduce((sum,item) => sum + (Number(item.amount) || 0),0).toLocaleString('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0})}</p></div>
                  <div className="rounded-xl bg-white p-3"><p className="text-xs text-slate-500">Número de gastos</p><p className="text-xl font-black">{budgetItems.length}</p></div>
                  <div className="rounded-xl bg-white p-3"><p className="text-xs text-slate-500">Promedio por gasto</p><p className="text-xl font-black">{(budgetItems.reduce((sum,item) => sum + (Number(item.amount) || 0),0)/budgetItems.length).toLocaleString('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0})}</p></div>
                </div>
                <div className="mt-3 space-y-3">{budgetItems.map((item,index) => <div key={item.id} className="rounded-xl bg-white p-3">
                  <div className="mb-2 flex items-center justify-between"><span className="text-xs font-black text-amber-800">Gasto {index+1}</span><button type="button" onClick={() => setBudgetItems(prev => prev.filter(row => row.id !== item.id))} className="text-xs font-bold text-red-600">Quitar</button></div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="text-xs font-bold sm:col-span-2">Concepto<input required maxLength={120} value={item.title} onChange={e => setBudgetItems(prev => prev.map(row => row.id === item.id ? {...row,title:e.target.value} : row))} placeholder="Ej. Combustible, almuerzo, lancha…" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal"/></label>
                    <label className="text-xs font-bold">Categoría<select value={item.category} onChange={e => setBudgetItems(prev => prev.map(row => row.id === item.id ? {...row,category:e.target.value} : row))} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal">{["Transporte","Hospedaje","Alimentación","Actividades","Compras","Otros"].map(category => <option key={category}>{category}</option>)}</select></label>
                    <label className="text-xs font-bold">Valor (COP)<input required type="number" min="0" step="1000" value={item.amount} onChange={e => setBudgetItems(prev => prev.map(row => row.id === item.id ? {...row,amount:Number(e.target.value)} : row))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal"/></label>
                    <label className="text-xs font-bold sm:col-span-2">¿Quién pagó?<select value={item.paid_by || ""} onChange={e => setBudgetItems(prev => prev.map(row => row.id === item.id ? {...row,paid_by:e.target.value || null} : row))} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal"><option value="">Por definir</option>{members.map(member => <option key={member.id} value={member.id}>{member.avatar_emoji} {member.display_name}</option>)}</select></label>
                  </div>
                </div>)}</div>
              </>}
            </div>
            <div className="mt-5"><p className="inline-flex items-center gap-2 text-sm font-bold"><Camera size={17}/> Fotografía del plan (opcional)</p>
              {editingEventId && events.find(item => item.id === editingEventId)?.photo_url && !removeExistingPhoto && !photo && <div className="mt-3"><img src={events.find(item => item.id === editingEventId)?.photo_url || ''} alt="Fotografía actual del evento" className="max-h-56 rounded-2xl object-cover"/><button type="button" onClick={() => setRemoveExistingPhoto(true)} className="mt-2 rounded-full bg-red-50 px-4 py-2 text-xs font-bold text-red-700">Quitar fotografía actual</button></div>}
              {editingEventId && removeExistingPhoto && <p className="mt-2 text-xs font-semibold text-amber-700">La fotografía actual se quitará al guardar.</p>}<input ref={photoRef} type="file" accept="image/*" onChange={e => choosePhoto(e.target.files?.[0])} className="mt-2 block w-full text-sm text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-emerald-50 file:px-4 file:py-2 file:font-bold file:text-emerald-800"/>{photoPreview && <div className="relative mt-3 w-fit"><img src={photoPreview} alt="Vista previa del evento" className="max-h-56 max-w-full rounded-2xl object-cover"/><button type="button" onClick={() => { setPhoto(null); if (photoRef.current) photoRef.current.value = ''; }} aria-label="Quitar fotografía" className="absolute right-2 top-2 rounded-full bg-white p-2 shadow"><X size={16}/></button></div>}<p className="mt-2 text-xs text-slate-400">Imagen de máximo 8 MB. Se almacenará de forma privada para la familia.</p></div>
            <div className="mt-5 flex flex-wrap gap-3"><button disabled={saving || !title.trim() || !startsAt} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-emerald-800 px-5 py-3 font-bold text-white disabled:opacity-50">{saving ? <><LoaderCircle size={17} className="animate-spin"/> Guardando…</> : <><Upload size={17}/> {editingEventId ? 'Guardar cambios' : 'Guardar en el calendario'}</>}</button><button type="button" disabled={saving} onClick={() => { resetEventForm(); setShowForm(false); setError(''); }} className="rounded-full border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600">Cancelar</button></div>
          </form>}

          <div className="mb-4 flex flex-wrap gap-2">
            {([{id:'upcoming',label:'Próximos'},{id:'past',label:'Pasados'},{id:'all',label:'Todos'}] as const).map(item => <button key={item.id} onClick={() => setView(item.id)} className={`rounded-full px-4 py-2 text-sm font-bold ${view === item.id ? 'bg-[#075f49] text-white' : 'bg-white text-slate-600 hover:bg-emerald-50'}`}>{item.label}</button>)}
          </div>

          {visibleEvents.length === 0 ? <div className="rounded-3xl bg-white p-8 text-center shadow-soft"><span className="text-4xl">🗓️</span><h3 className="mt-3 text-lg font-black">{view === 'past' ? 'Todavía no hay eventos anteriores' : 'Aún no hay planes guardados'}</h3><p className="mt-1 text-sm text-slate-500">{isParent ? 'Agrega un cumpleaños, paseo o actividad para comenzar a llenar el calendario.' : 'Pronto aparecerán aquí los planes de la familia.'}</p></div> :
            <div className="grid gap-4">{visibleEvents.map(event => {
              const creator = members.find(m => m.id === event.created_by);
              const isPast = new Date(event.starts_at).getTime() < Date.now();
              const items = event.packing_list || [];
              return <article key={event.id} className="overflow-hidden rounded-3xl bg-white shadow-soft">
                {event.photo_url && <img src={event.photo_url} alt={event.title} loading="lazy" className="h-52 w-full object-cover sm:h-64"/>}
                <div className="flex flex-wrap items-start justify-between gap-4 p-5 sm:p-6">
                  <div className="flex min-w-0 gap-4"><span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#FFF0C2] text-2xl">📅</span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-black">{event.title}</h3><span className={`rounded-full px-3 py-1 text-[11px] font-bold ${isPast ? 'bg-slate-100 text-slate-500' : 'bg-emerald-50 text-emerald-800'}`}>{isPast ? 'Realizado' : 'Próximo'}</span>{event.all_day && <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-900">Todo el día</span>}</div><p className="mt-2 flex items-center gap-2 text-sm font-semibold text-emerald-800"><Clock3 size={15}/>{localDateTime(event.starts_at)}{event.ends_at && ` – ${new Date(event.ends_at).toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'})}`}</p>{event.description && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{event.description}</p>}
                    {event.location && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.location)}`} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-emerald-800 underline underline-offset-4"><MapPin size={15}/>{event.location}<ExternalLink size={13}/></a>}
                    {items.length > 0 && <div className="mt-4 rounded-2xl bg-[#F3FBF6] p-4"><h4 className="flex items-center gap-2 text-sm font-black"><ListChecks size={16}/> Cosas por llevar ({items.length})</h4><ul className="mt-2 grid gap-2 sm:grid-cols-2">{items.map((item,index) => <li key={index} className="flex items-start gap-2 text-sm text-slate-700"><span className="mt-0.5 text-emerald-700">•</span>{item}</li>)}</ul></div>}
                    <div className="mt-4 rounded-2xl border border-rose-100 bg-[#FFF7F4] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div><h4 className="flex items-center gap-2 text-sm font-black"><Camera size={16}/> Galería del evento</h4><p className="mt-1 text-xs text-slate-500">{(event.gallery_photos || []).length} de 30 fotografías · Solo visibles para la familia</p></div>
                        {isParent && <label className={'inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#263238] px-4 py-2 text-xs font-bold text-white ' + (saving ? 'pointer-events-none opacity-50' : '')}><ImagePlus size={14}/> Agregar fotos<input type="file" accept="image/*" multiple disabled={saving || (event.gallery_photos || []).length >= MAX_EVENT_GALLERY_PHOTOS} onChange={e => { void uploadEventGallery(event, e.target.files); e.currentTarget.value = ''; }} className="hidden"/></label>}
                      </div>
                      {(event.gallery_photo_urls || []).length === 0 ? <div className="mt-3 rounded-xl bg-white px-4 py-6 text-center"><p className="text-2xl">📸</p><p className="mt-1 text-sm font-semibold text-slate-600">Guarden aquí las fotos de este momento.</p><p className="mt-1 text-xs text-slate-400">Puedes agregar varias imágenes de hasta 8 MB cada una.</p></div> :
                        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">{(event.gallery_photo_urls || []).map((photo,index) => <div key={photo.path} className="group relative overflow-hidden rounded-xl bg-white"><a href={photo.url} target="_blank" rel="noreferrer" aria-label={'Abrir fotografía ' + (index+1)}><img src={photo.url} alt={'Foto ' + (index+1) + ' de ' + event.title} loading="lazy" className="h-32 w-full object-cover transition group-hover:scale-105 sm:h-40"/></a>{isParent && <button type="button" onClick={() => void removeGalleryPhoto(event,photo.path)} disabled={saving} aria-label="Quitar fotografía" className="absolute right-2 top-2 rounded-full bg-white/95 p-2 text-red-600 shadow disabled:opacity-50"><X size={14}/></button>}</div>)}</div>}
                    </div>
                    {(event.itinerary || []).length > 0 && <div className="mt-4 rounded-2xl bg-[#EEF7FF] p-4">
                      <h4 className="flex items-center gap-2 text-sm font-black">🗺️ Itinerario del viaje</h4>
                      <div className="mt-3 space-y-4">{Object.entries((event.itinerary || []).reduce<Record<string, ItineraryItem[]>>((groups,item) => { (groups[item.date] ||= []).push(item); return groups; }, {})).sort(([a],[b]) => a.localeCompare(b)).map(([date,plans]) => <div key={date}>
                        <h5 className="mb-2 text-sm font-black capitalize text-slate-800">{new Date(date + "T12:00:00").toLocaleDateString("es-CO",{weekday:"long",day:"numeric",month:"long"})}</h5>
                        <div className="space-y-2 border-l-2 border-sky-200 pl-3">{plans.slice().sort((a,b) => a.time.localeCompare(b.time)).map(plan => <div key={plan.id} className="rounded-xl bg-white p-3"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-sky-50 px-2 py-1 text-xs font-black text-sky-800">{plan.time || "Hora por definir"}</span><p className="text-sm font-bold text-slate-800">{plan.title}</p></div>{plan.location && <a href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(plan.location)} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 underline"><MapPin size={12}/>{plan.location}<ExternalLink size={11}/></a>}{plan.notes && <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-500">{plan.notes}</p>}</div>)}</div>
                      </div>)}</div>
                    </div>}
                    {(event.budget_items || []).length > 0 && <div className="mt-4 rounded-2xl border border-amber-100 bg-[#FFFAEA] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-black">💰 Presupuesto del viaje</h4><span className="text-sm font-black text-amber-800">{(event.budget_items || []).reduce((sum,item) => sum + (Number(item.amount)||0),0).toLocaleString('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0})}</span></div>
                      <ul className="mt-3 space-y-2">{(event.budget_items || []).map(item => { const payer = members.find(member => member.id === item.paid_by); return <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-sm"><span><span className="font-bold">{item.title}</span><span className="ml-2 text-xs text-slate-500">{item.category}{payer ? ` · Pagó ${payer.display_name}` : ''}</span></span><span className="font-black text-slate-800">{Number(item.amount).toLocaleString('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0})}</span></li>; })}</ul>
                    </div>}
                    {(event.activities || []).length > 0 && <div className="mt-4 rounded-2xl bg-[#FFF9E9] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h4 className="flex items-center gap-2 text-sm font-black"><ListChecks size={16}/> Actividades del viaje</h4><span className="text-xs font-bold text-emerald-800">{(event.activities || []).filter(item => item.done).length} de {(event.activities || []).length} realizadas</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-white"><div className="h-full rounded-full bg-emerald-600 transition-all" style={{width: `${((event.activities || []).filter(item => item.done).length / (event.activities || []).length) * 100}%`}}/></div><ul className="mt-3 grid gap-2">{(event.activities || []).map(activity => {
                      const completedBy = members.find(member => member.id === activity.done_by);
                      return <li key={activity.id} className="rounded-xl bg-white/85 px-3 py-3">
                        <div className="flex items-start gap-3">
                          <input type="checkbox" checked={activity.done} disabled={saving} onChange={() => void toggleActivity(event, activity.id)} aria-label={`Marcar ${activity.title} como realizada`} className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-700"/>
                          <div className="min-w-0 flex-1">
                            <p className={`text-sm font-medium ${activity.done ? 'text-slate-400 line-through' : 'text-slate-700'}`}>{activity.title}</p>
                            {activity.done ? <p className="mt-1 text-xs font-semibold text-emerald-800">✓ Realizada por {completedBy ? `${completedBy.avatar_emoji} ${completedBy.display_name}` : 'un integrante'}{activity.done_at ? ` · ${new Date(activity.done_at).toLocaleDateString('es-CO')}` : ''}</p> :
                              <label className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">¿Quién la realizó?
                                <select value={activityActors[activity.id] || memberId} onChange={e => setActivityActors(prev => ({ ...prev, [activity.id]: e.target.value }))} className="max-w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700">
                                  {members.filter(member => isParent || member.id === memberId).map(member => <option key={member.id} value={member.id}>{member.avatar_emoji} {member.display_name}</option>)}
                                </select>
                              </label>}
                          </div>
                        </div>
                      </li>;
                    })}</ul></div>}
                    <p className="mt-3 text-xs text-slate-400">{creator ? `Agregado por ${creator.avatar_emoji} ${creator.display_name}` : 'Evento familiar'}</p>
                  </div></div>
                  {isParent && <div className="flex shrink-0 gap-2"><button onClick={() => startEditing(event)} disabled={saving} aria-label="Editar evento" className="rounded-full border border-emerald-200 p-3 text-emerald-800 hover:bg-emerald-50 disabled:opacity-50">✎</button><button onClick={() => void deleteEvent(event)} disabled={saving} aria-label="Eliminar evento" className="rounded-full border border-slate-200 p-3 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"><Trash2 size={17}/></button></div>}
                </div>
              </article>;
            })}</div>}
        </section>

        <section className="mt-8 rounded-3xl bg-[#FFF0C2] p-5 sm:p-6"><div className="flex items-start gap-3"><span className="text-2xl">💛</span><div><h2 className="font-black">Los planes también se convierten en recuerdos</h2><p className="mt-1 text-sm leading-6 text-amber-950/80">Cuando llegue el día, tomen fotos y guarden ese momento en el álbum familiar. ¡Cada plan es una oportunidad para estar JUNTOS!</p><Link href="/familia/recuerdos" className="mt-3 inline-flex text-sm font-bold text-amber-900 underline underline-offset-4">Ir al álbum de recuerdos →</Link></div></div></section>
        <footer className="py-8 text-center text-xs font-semibold text-slate-400">JUNTOS ♥ · EL SECRETO DEL BUEN VIVIR</footer>
      </div>
    </main>
  );
}

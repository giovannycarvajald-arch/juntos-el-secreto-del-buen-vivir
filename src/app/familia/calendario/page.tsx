'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ArrowLeft, CalendarDays, Clock3, Heart, LoaderCircle, MapPin, Plus, Trash2 } from 'lucide-react';

type EventRow = {
  id: string;
  title: string;
  description: string | null;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  created_by: string;
};

type Member = { id: string; display_name: string; avatar_emoji: string };

function localDateTime(value: string) {
  const date = new Date(value);
  return date.toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' });
}

function dateInputValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function FamilyCalendarPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [familyId, setFamilyId] = useState('');
  const [memberId, setMemberId] = useState('');
  const [isParent, setIsParent] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startsAt, setStartsAt] = useState(dateInputValue(new Date(Date.now() + 60 * 60 * 1000)));
  const [endsAt, setEndsAt] = useState('');
  const [allDay, setAllDay] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [view, setView] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const db = createClient();
    const { data: auth, error: authError } = await db.auth.getUser();
    if (authError || !auth.user) { router.replace('/familia'); return; }
    const { data: own, error: ownError } = await db.from('family_members')
      .select('id,family_id,role').eq('auth_user_id', auth.user.id).eq('is_active', true).limit(1).maybeSingle();
    if (ownError || !own) { setError(ownError?.message || 'No encontramos tu perfil familiar.'); setLoading(false); return; }
    setFamilyId(own.family_id);
    setMemberId(own.id);
    setIsParent(own.role === 'parent');
    const [eventsResult, membersResult] = await Promise.all([
      db.from('calendar_events').select('id,title,description,starts_at,ends_at,all_day,created_by')
        .eq('family_id', own.family_id).order('starts_at', { ascending: true }),
      db.from('family_members').select('id,display_name,avatar_emoji')
        .eq('family_id', own.family_id).eq('is_active', true).order('created_at', { ascending: true })
    ]);
    if (eventsResult.error || membersResult.error) {
      setError(eventsResult.error?.message || membersResult.error?.message || 'No pudimos cargar el calendario.');
      setLoading(false);
      return;
    }
    setEvents((eventsResult.data || []) as EventRow[]);
    setMembers((membersResult.data || []) as Member[]);
    setLoading(false);
  }, [router]);

  useEffect(() => { void load(); }, [load]);

  const visibleEvents = useMemo(() => {
    const now = Date.now();
    return events.filter(event => {
      const eventTime = new Date(event.starts_at).getTime();
      if (view === 'upcoming') return eventTime >= now;
      if (view === 'past') return eventTime < now;
      return true;
    });
  }, [events, view]);

  async function addEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !startsAt || saving) return;
    if (endsAt && new Date(endsAt).getTime() < new Date(startsAt).getTime()) {
      setError('La fecha de finalización no puede ser anterior al inicio.');
      return;
    }
    setSaving(true); setError(''); setNotice('');
    const db = createClient();
    const { error: insertError } = await db.from('calendar_events').insert({
      family_id: familyId,
      created_by: memberId,
      title: title.trim(),
      description: description.trim() || null,
      starts_at: new Date(startsAt).toISOString(),
      ends_at: endsAt ? new Date(endsAt).toISOString() : null,
      all_day: allDay
    });
    if (insertError) { setError(insertError.message); setSaving(false); return; }
    setTitle(''); setDescription(''); setEndsAt(''); setAllDay(false); setShowForm(false);
    setNotice('¡Evento agregado al calendario familiar!');
    setSaving(false);
    await load();
  }

  async function deleteEvent(id: string) {
    if (!isParent || saving) return;
    setSaving(true); setError(''); setNotice('');
    const db = createClient();
    const { error: deleteError } = await db.from('calendar_events').delete().eq('id', id).eq('family_id', familyId);
    if (deleteError) setError(deleteError.message);
    else { setEvents(prev => prev.filter(item => item.id !== id)); setNotice('Evento eliminado del calendario.'); }
    setSaving(false);
  }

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
            <div><p className="text-xs font-black uppercase tracking-[.16em] text-[#ff8066]">Nuestros planes</p><h2 className="mt-1 text-2xl font-black sm:text-3xl">Momentos en el calendario</h2><p className="mt-1 text-sm text-slate-500">Todos los integrantes pueden consultar los eventos; el adulto puede organizarlos.</p></div>
            {isParent && <button onClick={() => { setShowForm(v => !v); setError(''); setNotice(''); }} className="inline-flex items-center gap-2 rounded-full bg-[#263238] px-5 py-3 text-sm font-bold text-white"><Plus size={17}/>{showForm ? 'Cerrar' : 'Agregar evento'}</button>}
          </div>

          {showForm && isParent && <form onSubmit={addEvent} className="mb-6 rounded-3xl bg-white p-5 shadow-soft sm:p-7">
            <h3 className="text-lg font-black">Organizar un nuevo momento</h3>
            <label className="mt-4 block text-sm font-bold">Nombre del evento<input required maxLength={100} value={title} onChange={e => setTitle(e.target.value)} placeholder="Ej. Paseo familiar a la playa" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-emerald-600"/></label>
            <label className="mt-4 block text-sm font-bold">Descripción (opcional)<textarea maxLength={600} rows={3} value={description} onChange={e => setDescription(e.target.value)} placeholder="Detalles, lugar, qué debemos llevar…" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-emerald-600"/></label>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-bold">Fecha y hora de inicio<input required type="datetime-local" value={startsAt} onChange={e => setStartsAt(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 font-normal"/></label>
              <label className="block text-sm font-bold">Fecha y hora de finalización (opcional)<input type="datetime-local" min={startsAt} value={endsAt} onChange={e => setEndsAt(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 font-normal"/></label>
            </div>
            <label className="mt-4 flex items-center gap-3 text-sm font-semibold"><input type="checkbox" checked={allDay} onChange={e => setAllDay(e.target.checked)} className="h-4 w-4 accent-emerald-700"/> Es un evento de todo el día</label>
            <button disabled={saving || !title.trim() || !startsAt} className="mt-5 w-full rounded-full bg-emerald-800 px-5 py-3 font-bold text-white disabled:opacity-50">{saving ? 'Guardando…' : 'Guardar en el calendario'}</button>
          </form>}

          <div className="mb-4 flex flex-wrap gap-2">
            {([{id:'upcoming',label:'Próximos'},{id:'past',label:'Pasados'},{id:'all',label:'Todos'}] as const).map(item => <button key={item.id} onClick={() => setView(item.id)} className={`rounded-full px-4 py-2 text-sm font-bold ${view === item.id ? 'bg-[#075f49] text-white' : 'bg-white text-slate-600 hover:bg-emerald-50'}`}>{item.label}</button>)}
          </div>

          {visibleEvents.length === 0 ? <div className="rounded-3xl bg-white p-8 text-center shadow-soft"><span className="text-4xl">🗓️</span><h3 className="mt-3 text-lg font-black">{view === 'past' ? 'Todavía no hay eventos anteriores' : 'Aún no hay planes guardados'}</h3><p className="mt-1 text-sm text-slate-500">{isParent ? 'Agrega un cumpleaños, paseo o actividad para comenzar a llenar el calendario.' : 'Pronto aparecerán aquí los planes de la familia.'}</p></div> :
            <div className="grid gap-3">{visibleEvents.map(event => {
              const creator = members.find(m => m.id === event.created_by);
              const isPast = new Date(event.starts_at).getTime() < Date.now();
              return <article key={event.id} className="flex flex-wrap items-start justify-between gap-4 rounded-3xl bg-white p-5 shadow-soft sm:p-6">
                <div className="flex min-w-0 gap-4"><span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#FFF0C2] text-2xl">📅</span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-black">{event.title}</h3><span className={`rounded-full px-3 py-1 text-[11px] font-bold ${isPast ? 'bg-slate-100 text-slate-500' : 'bg-emerald-50 text-emerald-800'}`}>{isPast ? 'Realizado' : 'Próximo'}</span>{event.all_day && <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-900">Todo el día</span>}</div><p className="mt-2 flex items-center gap-2 text-sm font-semibold text-emerald-800"><Clock3 size={15}/>{localDateTime(event.starts_at)}{event.ends_at && ` – ${new Date(event.ends_at).toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'})}`}</p>{event.description && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{event.description}</p>}<p className="mt-3 text-xs text-slate-400">{creator ? `Agregado por ${creator.avatar_emoji} ${creator.display_name}` : 'Evento familiar'}</p></div></div>
                {isParent && <button onClick={() => void deleteEvent(event.id)} disabled={saving} aria-label={`Eliminar ${event.title}`} className="rounded-full border border-slate-200 p-3 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"><Trash2 size={17}/></button>}
              </article>;
            })}</div>}
        </section>

        <section className="mt-8 rounded-3xl bg-[#FFF0C2] p-5 sm:p-6"><div className="flex items-start gap-3"><span className="text-2xl">💛</span><div><h2 className="font-black">Los planes también se convierten en recuerdos</h2><p className="mt-1 text-sm leading-6 text-amber-950/80">Cuando llegue el día, tomen fotos y guarden ese momento en el álbum familiar. ¡Cada plan es una oportunidad para estar JUNTOS!</p><Link href="/familia/recuerdos" className="mt-3 inline-flex text-sm font-bold text-amber-900 underline underline-offset-4">Ir al álbum de recuerdos →</Link></div></div></section>
        <footer className="py-8 text-center text-xs font-semibold text-slate-400">JUNTOS ♥ · EL SECRETO DEL BUEN VIVIR</footer>
      </div>
    </main>
  );
}

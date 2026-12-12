'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Heart, Users, UserPlus, LogOut, ShieldCheck, LoaderCircle, Pencil, X, Check } from 'lucide-react';

type Member = {
  id: string;
  family_id: string;
  display_name: string;
  role: 'parent' | 'child';
  access_mode: 'managed' | 'pin';
  avatar_emoji: string;
  created_at: string;
};

const avatars = [
  '😊','🦊','🐻','🐼','🦁','🐸','🐨','🐱','🦄','🐯','🐰','🐵',
  // Sonic-inspired choices
  '🦔💨','🦔💙','🦔🌀','🦔⭐','🦔💍','🦔⚡',
  // K-pop fantasy warrior-inspired choices
  '🎤⚔️💖','🎤✨🗡️','🎶🛡️💜','🎤🌟⚔️','💗🎵🗡️','🎧✨🛡️',
  // Dragon Ball-inspired choices
  '🐉🟠','🟠⭐','🟠🟠','🐲⚡','🥋🔥','☄️🟠',
  // Powerpuff Girls-inspired choices
  '💗⭐','💙🪽','💚✨','💗🪽','💙⭐','💚🪽'
];

export default function FamilyDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [familyId, setFamilyId] = useState('');
  const [familyName, setFamilyName] = useState('Nuestra familia');
  const [members, setMembers] = useState<Member[]>([]);
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<'parent' | 'child'>('child');
  const [avatar, setAvatar] = useState('😊');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState('');
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editAvatar, setEditAvatar] = useState('😊');

  const loadFamily = useCallback(async () => {
    setLoading(true);
    setError('');
    const supabase = createClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      router.replace('/familia');
      return;
    }

    const { data: ownMember, error: memberError } = await supabase
      .from('family_members')
      .select('id,family_id,display_name,role,access_mode,avatar_emoji')
      .eq('auth_user_id', authData.user.id)
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();

    if (memberError) {
      setError(memberError.message);
      setLoading(false);
      return;
    }
    if (!ownMember) {
      setError('Tu cuenta todavía no está vinculada a un espacio familiar. Vuelve a iniciar sesión para completar la configuración.');
      setLoading(false);
      return;
    }

    const id = ownMember.family_id as string;
    setFamilyId(id);
    const [{ data: family, error: familyError }, { data: roster, error: rosterError }] = await Promise.all([
      supabase.from('families').select('id,name').eq('id', id).single(),
      supabase.from('family_members').select('id,family_id,display_name,role,access_mode,avatar_emoji,created_at').eq('family_id', id).eq('is_active', true).order('created_at', { ascending: true }),
    ]);

    if (familyError) setError(familyError.message);
    else if (family?.name) setFamilyName(family.name);
    if (rosterError) setError(rosterError.message);
    else setMembers((roster || []) as Member[]);
    setLoading(false);
  }, [router]);

  useEffect(() => { void loadFamily(); }, [loadFamily]);

  async function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!displayName.trim()) {
      setError('Escribe el nombre del integrante.');
      return;
    }
    setSaving(true);
    const supabase = createClient();
    const { error: insertError } = await supabase.from('family_members').insert({
      family_id: familyId,
      display_name: displayName.trim(),
      role,
      access_mode: 'managed',
      avatar_emoji: avatar,
    });
    if (insertError) {
      setError(insertError.message);
      setSaving(false);
      return;
    }
    setDisplayName('');
    setRole('child');
    setAvatar('😊');
    setShowForm(false);
    setNotice('¡Integrante agregado a la familia!');
    setSaving(false);
    await loadFamily();
  }

  function startEditMember(member: Member) {
    setEditingMemberId(member.id);
    setEditDisplayName(member.display_name);
    setEditAvatar(member.avatar_emoji);
    setError(''); setNotice('');
  }

  async function saveMemberChanges(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = editDisplayName.trim();
    if (!cleanName) { setError('Escribe el nombre del integrante.'); return; }
    if (!editingMemberId) return;
    setSaving(true); setError(''); setNotice('');
    const supabase = createClient();
    const { error: updateError } = await supabase.from('family_members').update({ display_name: cleanName, avatar_emoji: editAvatar }).eq('id', editingMemberId).eq('family_id', familyId);
    if (updateError) { setError(updateError.message); setSaving(false); return; }
    setEditingMemberId(''); setNotice('¡Perfil familiar actualizado!'); setSaving(false);
    await loadFamily();
  }

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace('/familia');
  }

  if (loading) return <main className="grid min-h-screen place-items-center bg-[#fff9f0] p-6"><div className="flex items-center gap-3 rounded-2xl bg-white px-6 py-5 shadow-soft"><LoaderCircle className="animate-spin text-emerald-700"/><span className="font-semibold">Preparando tu espacio familiar…</span></div></main>;

  return (
    <main className="min-h-screen bg-[#fff9f0] px-4 py-6 text-[#263238] sm:px-8 sm:py-9">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#ff8066] text-white shadow-soft"><Heart fill="currentColor" size={21}/></span>
            <span><strong className="block text-xl font-black tracking-tight">JUNTOS</strong><small className="block text-[9px] font-bold tracking-[.18em] text-slate-500">EL SECRETO DEL BUEN VIVIR</small></span>
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/" className="rounded-full bg-white px-4 py-2 text-sm font-bold text-emerald-800 shadow-sm hover:bg-emerald-50">Inicio</Link>
            <button onClick={signOut} className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-slate-500 hover:bg-white"><LogOut size={16}/> Salir</button>
          </div>
        </header>

        <section className="mt-8 rounded-[2rem] bg-[#DDF4E7] p-6 shadow-soft sm:p-9">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 text-xs font-bold text-emerald-800"><Heart size={13} fill="currentColor"/> Nuestro espacio privado</span>
              <h1 className="mt-4 text-3xl font-black sm:text-4xl">{familyName}</h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-700 sm:text-base">Un lugar para organizar actividades, celebrar logros y guardar los momentos que vivimos juntos.</p>
            </div>
            <div className="grid h-16 w-16 place-items-center rounded-3xl bg-white/80 text-3xl">🏡</div>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <div className="rounded-2xl bg-white/80 px-4 py-3"><p className="text-2xl font-black">{members.length}</p><p className="text-xs font-semibold text-slate-500">Integrantes</p></div>
            <div className="rounded-2xl bg-white/80 px-4 py-3"><p className="text-2xl font-black">{members.filter(m=>m.role==='child').length}</p><p className="text-xs font-semibold text-slate-500">Perfiles infantiles</p></div>
          </div>
        </section>

        <section className="mt-8 grid gap-4 sm:grid-cols-2">
          <Link href="/familia/arcade/matematicas" className="group rounded-3xl bg-[#DDEBFF] p-6 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lg">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-2xl">🧮</span>
            <h2 className="mt-4 text-xl font-black">JUNTOS ARCADE: Reto matemático</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">Entrena tu mente con desafíos adaptados a cada edad. Juega individualmente o compite por turnos en familia.</p>
            <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-blue-900">¡Jugar ahora! <span aria-hidden="true">→</span></span>
          </Link>
          <Link href="/familia/retos" className="group rounded-3xl bg-[#FFF0C2] p-6 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lg">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-2xl">⭐</span>
            <h2 className="mt-4 text-xl font-black">Retos diarios</h2>
            <p className="mt-1 text-sm leading-6 text-amber-950/80">Pequeñas misiones para jugar, conversar y sumar puntos en familia.</p>
            <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-amber-900">Ver retos <span aria-hidden="true">→</span></span>
          </Link>
          <Link href="/familia/ruleta" className="group rounded-3xl bg-[#DDF4E7] p-6 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lg">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-2xl">🎡</span>
            <h2 className="mt-4 text-xl font-black">Ruleta familiar</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">Dejen que el azar elija una actividad sorpresa para compartir juntos.</p>
            <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-emerald-800">Girar la ruleta <span aria-hidden="true">→</span></span>
          </Link>
          <Link href="/familia/concurso" className="group rounded-3xl bg-[#FFF0C2] p-6 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lg">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-2xl">🏆</span>
            <h2 className="mt-4 text-xl font-black">El gran reto millonario</h2>
            <p className="mt-1 text-sm leading-6 text-amber-950/80">Un concurso de seis categorías para jugar por turnos y poner a prueba lo que sabemos.</p>
            <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-amber-900">¡Jugar en familia! <span aria-hidden="true">→</span></span>
          </Link>
          <Link href="/familia/preguntas" className="group rounded-3xl bg-[#DDF4E7] p-6 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lg">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-2xl">💬</span>
            <h2 className="mt-4 text-xl font-black">Preguntas familiares</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">Conversen, compartan historias y descubran algo nuevo unos de otros.</p>
            <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-emerald-800">Descubrir preguntas <span aria-hidden="true">→</span></span>
          </Link>
          <Link href="/familia/historias" className="group rounded-3xl bg-[#FBE4E8] p-6 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lg">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-2xl">📖</span>
            <h2 className="mt-4 text-xl font-black">Nuestro libro de historias</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">Vuelvan a leer las respuestas, recuerdos y sueños que cada integrante ha compartido.</p>
            <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-rose-800">Leer nuestras historias <span aria-hidden="true">→</span></span>
          </Link>
          <Link href="/familia/recuerdos" className="group rounded-3xl bg-[#FFF0C2] p-6 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lg">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-2xl">📸</span>
            <h2 className="mt-4 text-xl font-black">Álbum de recuerdos</h2>
            <p className="mt-1 text-sm leading-6 text-amber-950/80">Guarden fotos, historias y momentos especiales de nuestra familia.</p>
            <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-amber-900">Ver recuerdos <span aria-hidden="true">→</span></span>
          </Link>
          <Link href="/familia/calendario" className="group rounded-3xl bg-[#FBE4E8] p-6 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lg">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-2xl">🗓️</span>
            <h2 className="mt-4 text-xl font-black">Calendario familiar</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">Organicemos cumpleaños, paseos, celebraciones y actividades especiales.</p>
            <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-rose-800">Ver calendario <span aria-hidden="true">→</span></span>
          </Link>
          <Link href="/familia/recompensas" className="group rounded-3xl bg-white p-6 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lg">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#DDF4E7] text-2xl">🏆</span>
            <h2 className="mt-4 text-xl font-black">Puntos y recompensas</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">Consulten los puntos de cada integrante y cámbienlos por premios familiares.</p>
            <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-emerald-800">Ver premios <span aria-hidden="true">→</span></span>
          </Link>
        </section>

        <section className="mt-8">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div><p className="text-xs font-black uppercase tracking-[.16em] text-[#ff8066]">Nuestro equipo</p><h2 className="mt-1 text-2xl font-black sm:text-3xl">Las personas que hacen JUNTOS</h2><p className="mt-1 text-sm text-slate-500">Cada integrante tiene su propio perfil dentro de la familia.</p></div>
            <button onClick={()=>{setShowForm(v=>!v);setError('');setNotice('');}} className="inline-flex items-center gap-2 rounded-full bg-[#263238] px-5 py-3 text-sm font-bold text-white shadow-soft transition hover:bg-emerald-800"><UserPlus size={17}/>{showForm?'Cerrar':'Agregar integrante'}</button>
          </div>

          {error && <p role="alert" className="mb-4 rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
          {notice && <p role="status" className="mb-4 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}

          {showForm && <form onSubmit={addMember} className="mb-6 rounded-3xl bg-white p-5 shadow-soft sm:p-6">
            <h3 className="text-lg font-black">Agregar a alguien especial</h3>
            <p className="mt-1 text-sm text-slate-500">Estos perfiles serán administrados por el adulto responsable. No necesitan correo ni contraseña.</p>
            <label className="mt-5 block text-sm font-bold">Nombre del integrante<input autoFocus required maxLength={60} value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="¿Cómo le llamamos?" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-emerald-600"/></label>
            <div className="mt-4"><p className="text-sm font-bold">Tipo de perfil</p><div className="mt-2 grid grid-cols-2 gap-3">
              <button type="button" onClick={()=>setRole('parent')} className={`rounded-2xl border p-3 text-left ${role==='parent'?'border-emerald-600 bg-emerald-50':'border-slate-200'}`}><span className="text-xl">🧑‍🤝‍🧑</span><strong className="mt-1 block text-sm">Adulto</strong><small className="text-xs text-slate-500">Perfil familiar adulto</small></button>
              <button type="button" onClick={()=>setRole('child')} className={`rounded-2xl border p-3 text-left ${role==='child'?'border-emerald-600 bg-emerald-50':'border-slate-200'}`}><span className="text-xl">🧒</span><strong className="mt-1 block text-sm">Niño o niña</strong><small className="text-xs text-slate-500">Perfil infantil</small></button>
            </div></div>
            <div className="mt-4"><p className="text-sm font-bold">Elige un avatar</p><div className="mt-2 flex flex-wrap gap-2">{avatars.map(item=><button key={item} type="button" aria-label={`Avatar ${item}`} onClick={()=>setAvatar(item)} className={`grid h-11 w-11 place-items-center rounded-xl border text-xl ${avatar===item?'border-emerald-600 bg-emerald-50':'border-slate-200 bg-white'}`}>{item}</button>)}</div></div>
            <button disabled={saving} type="submit" className="mt-5 w-full rounded-full bg-emerald-800 px-5 py-3 font-bold text-white disabled:opacity-60">{saving?'Guardando…':'Guardar integrante'}</button>
          </form>}

          {members.length===0 ? <div className="rounded-3xl bg-white p-8 text-center shadow-soft"><Users className="mx-auto text-emerald-700" size={35}/><h3 className="mt-3 text-lg font-black">Tu familia empieza aquí</h3><p className="mt-1 text-sm text-slate-500">Agrega a las personas con quienes quieres crear más momentos.</p></div> :
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{members.map(member=><article key={member.id} className="rounded-3xl bg-white p-5 shadow-soft">
              <div className="flex items-center gap-4"><span className="grid h-16 w-16 place-items-center rounded-2xl bg-[#fff0c2] text-3xl">{member.avatar_emoji}</span><div className="min-w-0"><h3 className="truncate text-lg font-black">{member.display_name}</h3><span className={`mt-1 inline-flex rounded-full px-3 py-1 text-xs font-bold ${member.role==='parent'?'bg-violet-50 text-violet-800':'bg-emerald-50 text-emerald-800'}`}>{member.role==='parent'?'Adulto':'Niño o niña'}</span></div></div>
              <div className="mt-4 flex items-center gap-2 text-xs text-slate-500"><ShieldCheck size={14} className="text-emerald-700"/> Perfil administrado por la familia</div>
              {editingMemberId===member.id ? <form onSubmit={saveMemberChanges} className="mt-4 rounded-2xl bg-[#fff9f0] p-4">
                <label className="block text-sm font-bold">Nombre<input required maxLength={60} value={editDisplayName} onChange={e=>setEditDisplayName(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-emerald-600"/></label>
                <p className="mt-4 text-sm font-bold">Elige un icono</p>
                <div className="mt-2 flex flex-wrap gap-2">{avatars.map(item=><button key={item} type="button" aria-label={`Avatar ${item}`} onClick={()=>setEditAvatar(item)} className={`grid h-10 w-10 place-items-center rounded-xl border text-xl ${editAvatar===item?'border-emerald-600 bg-emerald-50':'border-slate-200 bg-white'}`}>{item}</button>)}</div>
                <div className="mt-4 flex gap-2"><button type="submit" disabled={saving} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-emerald-800 px-3 py-2 text-sm font-bold text-white disabled:opacity-50"><Check size={15}/>{saving?'Guardando…':'Guardar'}</button><button type="button" onClick={()=>setEditingMemberId('')} className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-600"><X size={15}/>Cancelar</button></div>
              </form> : <button type="button" onClick={()=>startEditMember(member)} className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-700 px-4 py-2 text-sm font-bold text-emerald-800 hover:bg-emerald-50"><Pencil size={14}/>Editar nombre e icono</button>}
            </article>)}</div>      }
        </section>

        <section className="mt-9 rounded-3xl bg-[#FFF0C2] p-6 sm:p-7">
          <div className="flex items-start gap-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-2xl">✨</span><div><h2 className="text-lg font-black">Un pequeño recordatorio</h2><p className="mt-1 text-sm leading-6 text-amber-950/80">La tecnología organiza la experiencia, pero los mejores momentos suceden fuera de la pantalla. ¡Vamos a disfrutar el tiempo juntos!</p></div></div>
        </section>
        <footer className="py-8 text-center text-xs font-semibold text-slate-400">JUNTOS ♥ · EL SECRETO DEL BUEN VIVIR</footer>
      </div>
    </main>
  );
}

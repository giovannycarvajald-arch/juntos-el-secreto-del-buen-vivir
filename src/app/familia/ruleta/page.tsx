'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, LoaderCircle, RotateCw, Sparkles, Star, Trophy } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

type Activity = {
  title: string;
  description: string;
  category: string;
  minutes: number;
  points: number;
  emoji: string;
};

const activities: Activity[] = [
  { title: 'Baile congelado', description: 'Pongan una canción, bailen y quédense quietos cuando la música se detenga.', category: 'Movimiento', minutes: 15, points: 20, emoji: '💃' },
  { title: 'El detective familiar', description: 'Cada persona cuenta tres cosas sobre sí misma: dos verdaderas y una inventada. ¡Descubran cuál es la mentira!', category: 'Conexión familiar', minutes: 15, points: 20, emoji: '🕵️' },
  { title: 'Construcción en equipo', description: 'Construyan juntos una torre, una casa o una figura usando objetos seguros que tengan en casa.', category: 'Creatividad', minutes: 20, points: 25, emoji: '🧱' },
  { title: 'Misión abrazo', description: 'Regálale a cada integrante un abrazo y dile algo que agradeces de esa persona.', category: 'Amabilidad', minutes: 10, points: 15, emoji: '🫶' },
  { title: 'Cuento compartido', description: 'Inventen una historia entre todos. Cada integrante agrega una frase para continuar la aventura.', category: 'Aprendizaje', minutes: 15, points: 20, emoji: '📖' },
  { title: 'Búsqueda del tesoro', description: 'Escondan un objeto y den pistas para que los demás lo encuentren.', category: 'Creatividad', minutes: 15, points: 20, emoji: '🗺️' },
  { title: 'Ayudantes por un día', description: 'Elijan una pequeña tarea del hogar y complétenla juntos como equipo.', category: 'Hogar', minutes: 15, points: 15, emoji: '🏡' },
  { title: 'Ronda de gratitud', description: 'Por turnos, cada integrante dice algo bonito que agradece de otro miembro de la familia.', category: 'Amabilidad', minutes: 10, points: 15, emoji: '💛' },
  { title: 'Foto para el álbum familiar', description: 'Tómense una fotografía juntos, entren al Álbum de recuerdos de JUNTOS y guárdenla con un título y una pequeña historia de ese momento.', category: 'Recuerdos', minutes: 10, points: 20, emoji: '📸' },
];

const wheelColors = ['#F8C66D', '#F58C79', '#B9DCC8', '#A9C8E8', '#E9C5E9', '#F5D98A', '#A8D8CB', '#F3B9A8', '#F6C6A8'];
const wheelSegment = 360 / activities.length;
const wheelBackground = `conic-gradient(${activities.map((_, i) => `${wheelColors[i]} ${i * wheelSegment}deg ${(i + 1) * wheelSegment}deg`).join(', ')})`;

function todayLocal() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}

export default function FamilyRoulettePage() {
  const router = useRouter();
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [selected, setSelected] = useState<Activity | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function spin() {
    if (spinning || saving) return;
    setNotice('');
    setError('');
    setSelected(null);
    const index = Math.floor(Math.random() * activities.length);
    const target = index * wheelSegment + wheelSegment / 2;
    const extra = (360 - ((target + rotation) % 360) + 360) % 360;
    const nextRotation = rotation + 360 * 6 + extra;
    setSpinning(true);
    setRotation(nextRotation);
    timer.current = setTimeout(() => {
      setSelected(activities[index]);
      setSpinning(false);
    }, 4300);
  }

  async function assignSelected() {
    if (!selected || saving) return;
    setSaving(true);
    setError('');
    setNotice('');
    const db = createClient();
    const { error: rpcError } = await db.rpc('create_family_challenge_assignment', {
      p_title: selected.title,
      p_description: selected.description,
      p_category: selected.category,
      p_duration_minutes: selected.minutes,
      p_points: selected.points,
      p_assigned_for: todayLocal(),
    });
    if (rpcError) {
      setError(rpcError.message);
      setSaving(false);
      return;
    }
    setNotice('¡Actividad convertida en el reto de hoy! Ya está disponible para toda la familia.');
    setSaving(false);
  }

  return (
    <main className="min-h-screen bg-[#fff9f0] px-4 py-6 text-[#263238] sm:px-8 sm:py-9">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/familia/panel" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-emerald-800 shadow-sm"><ArrowLeft size={16}/> Volver a mi familia</Link>
          <span className="inline-flex items-center gap-2 text-sm font-black"><Sparkles size={16} className="text-[#ff8066]"/> JUNTOS</span>
        </header>

        <section className="mt-7 rounded-[2rem] bg-[#DDF4E7] p-6 text-center shadow-soft sm:p-9">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 text-xs font-bold text-emerald-800"><Sparkles size={13}/> Una sorpresa para compartir</span>
          <h1 className="mt-4 text-3xl font-black sm:text-4xl">Ruleta familiar</h1>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-700 sm:text-base">¿No saben qué hacer juntos? Giren la ruleta y dejen que el azar elija su próximo momento en familia.</p>
        </section>

        <section className="mt-8 grid items-center gap-8 rounded-[2rem] bg-white p-5 shadow-soft sm:p-8 lg:grid-cols-[1fr_0.9fr]">
          <div className="flex flex-col items-center">
            <div className="relative mx-auto h-[300px] w-[300px] sm:h-[360px] sm:w-[360px]">
              <div className="absolute left-1/2 top-[-8px] z-20 -translate-x-1/2 drop-shadow-md" aria-hidden="true">
                <div className="h-0 w-0 border-l-[16px] border-r-[16px] border-t-[30px] border-l-transparent border-r-transparent border-t-[#263238]"/>
              </div>
              <div className="absolute inset-1 rounded-full border-[9px] border-[#263238] shadow-[0_12px_30px_rgba(38,50,56,0.16)]" style={{ transform: `rotate(${rotation}deg)`, transition: spinning ? 'transform 4.3s cubic-bezier(0.12, 0.78, 0.12, 1)' : 'none', background: wheelBackground }}>
                {activities.map((activity, i) => (
                  <div key={activity.title} className="absolute left-1/2 top-1/2 flex w-[94px] -translate-x-1/2 -translate-y-1/2 flex-col items-center text-center sm:w-[112px]" style={{ transform: `translate(-50%, -50%) rotate(${i * wheelSegment + wheelSegment / 2}deg) translateY(clamp(-126px, -35vw, -104px)) rotate(-${i * wheelSegment + wheelSegment / 2}deg)` }}>
                    <span className="text-xl sm:text-2xl">{activity.emoji}</span>
                    <span className="mt-0.5 max-w-[72px] text-[8px] font-black leading-[1.05] text-[#263238] sm:max-w-[82px] sm:text-[9px]">{(['Baile congelado','Detective','Construcción','Abrazo','Cuento','Tesoro','Ayudantes','Gratitud','Foto familiar'][i])}</span>
                  </div>
                ))}
              </div>
              <div className="absolute left-1/2 top-1/2 z-10 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-[5px] border-white bg-[#263238] text-white shadow-lg sm:h-20 sm:w-20">
                <Star size={25} fill="currentColor"/>
              </div>
            </div>
            <button onClick={spin} disabled={spinning || saving} className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#263238] px-8 py-4 text-base font-black text-white shadow-soft transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60">
              {spinning ? <><LoaderCircle size={19} className="animate-spin"/> Girando…</> : <><RotateCw size={19}/> ¡Girar la ruleta!</>}
            </button>
            <p className="mt-3 text-center text-xs text-slate-500">Cada giro descubre una actividad sorpresa.</p>
          </div>

          <div className="min-h-[260px] rounded-3xl bg-[#fff9f0] p-5 sm:p-6">
            {!selected && !spinning && <div className="flex h-full min-h-[220px] flex-col items-center justify-center text-center"><span className="text-5xl">🎁</span><h2 className="mt-4 text-xl font-black">¿Qué haremos hoy?</h2><p className="mt-2 max-w-xs text-sm leading-6 text-slate-600">Presionen el botón para descubrir una actividad que puedan disfrutar todos juntos.</p></div>}
            {spinning && <div className="flex h-full min-h-[220px] flex-col items-center justify-center text-center"><LoaderCircle size={38} className="animate-spin text-emerald-700"/><h2 className="mt-4 text-xl font-black">La suerte está decidiendo…</h2><p className="mt-2 text-sm text-slate-500">¡Prepárense para compartir!</p></div>}
            {selected && !spinning && <div className="flex h-full flex-col">
              <span className="inline-flex w-fit items-center gap-1 rounded-full bg-[#FFF0C2] px-3 py-1 text-xs font-bold text-amber-900"><Trophy size={13}/> ¡Actividad elegida!</span>
              <div className="mt-4 flex items-center gap-3"><span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-3xl">{selected.emoji}</span><div><h2 className="text-xl font-black">{selected.title}</h2><p className="text-xs font-semibold text-slate-500">{selected.category}</p></div></div>
              <p className="mt-4 text-sm leading-6 text-slate-700">{selected.description}</p>
              <div className="mt-4 flex flex-wrap gap-2"><span className="rounded-full bg-white px-3 py-2 text-xs font-bold text-slate-600">⏱ {selected.minutes} minutos</span><span className="rounded-full bg-emerald-100 px-3 py-2 text-xs font-bold text-emerald-800">⭐ {selected.points} puntos</span></div>
              <button onClick={() => void assignSelected()} disabled={saving} className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-800 px-5 py-3 font-bold text-white disabled:opacity-60">
                {saving ? <><LoaderCircle size={17} className="animate-spin"/> Asignando…</> : <><CheckCircle2 size={17}/> Convertir en reto de hoy</>}
              </button>
              <button onClick={spin} disabled={spinning || saving} className="mt-2 w-full rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50">Girar otra vez</button>
            </div>}
          </div>
        </section>

        {error && <p role="alert" className="mt-5 rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
        {notice && <div role="status" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800"><span>{notice}</span><button onClick={() => router.push('/familia/retos')} className="rounded-full bg-emerald-800 px-4 py-2 font-bold text-white">Ver mis retos</button></div>}

        <section className="mt-8 rounded-3xl bg-[#FFF0C2] p-6"><h2 className="font-black">La regla de oro de JUNTOS</h2><p className="mt-1 text-sm leading-6 text-amber-950/80">La ruleta solo propone el plan. Lo importante es dejar las pantallas a un lado y disfrutar el momento en familia.</p></section>
        <footer className="py-8 text-center text-xs font-semibold text-slate-400">JUNTOS ♥ · EL SECRETO DEL BUEN VIVIR</footer>
      </div>
    </main>
  );
}

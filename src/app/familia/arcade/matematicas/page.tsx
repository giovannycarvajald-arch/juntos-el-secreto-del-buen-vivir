'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ArrowLeft, Brain, CheckCircle2, Clock3, Heart, LoaderCircle, RotateCcw, Sparkles, Trophy, Users } from 'lucide-react';

type Member = { id: string; display_name: string; avatar_emoji: string; role: 'parent' | 'child' };
type Player = Member & { age: number };
type Question = { prompt: string; answer: number; options: number[]; explanation: string };

const QUESTIONS_PER_PLAYER = 8;
const POINTS_PER_ANSWER = 5;
const shuffle = <T,>(items: T[]) => [...items].sort(() => Math.random() - 0.5);
const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

function makeQuestion(age: number): Question {
  let prompt = '';
  let answer = 0;
  let explanation = '';

  if (age <= 6) {
    const a = rand(1, 5), b = rand(1, 5);
    if (Math.random() < 0.7 || a + b <= 10) {
      answer = a + b; prompt = `¿Cuánto es ${a} + ${b}?`; explanation = `${a} + ${b} = ${answer}. ¡Puedes contar con tus dedos!`;
    } else {
      const high = Math.max(a, b), low = Math.min(a, b);
      answer = high - low; prompt = `¿Cuánto es ${high} − ${low}?`; explanation = `${high} − ${low} = ${answer}.`;
    }
  } else if (age <= 9) {
    const operation = rand(0, 3);
    const a = rand(2, 12), b = rand(2, 10);
    if (operation === 0) { answer = a + b; prompt = `¿Cuánto es ${a} + ${b}?`; }
    else if (operation === 1) { const high = Math.max(a, b), low = Math.min(a, b); answer = high - low; prompt = `¿Cuánto es ${high} − ${low}?`; }
    else if (operation === 2) { answer = a * b; prompt = `¿Cuánto es ${a} × ${b}?`; }
    else { answer = a; prompt = `Si ${a * b} se reparte en partes iguales entre ${b} personas, ¿cuánto recibe cada una?`; }
    explanation = `La operación da ${answer}.`;
  } else if (age <= 13) {
    const operation = rand(0, 3);
    const a = rand(10, 35), b = rand(2, 12);
    if (operation === 0) { answer = a * b; prompt = `¿Cuánto es ${a} × ${b}?`; }
    else if (operation === 1) { answer = a + b * 2; prompt = `Resuelve: ${a} + (${b} × 2)`; }
    else if (operation === 2) { answer = a * b - a; prompt = `Resuelve: (${a} × ${b}) − ${a}`; }
    else { answer = a; prompt = `¿Cuánto es ${a * b} ÷ ${b}?`; }
    explanation = `Al resolver la operación, el resultado es ${answer}.`;
  } else {
    const operation = rand(0, 3);
    const a = rand(3, 15), b = rand(2, 12);
    if (operation === 0) { answer = a * a; prompt = `¿Cuánto es ${a}²?`; }
    else if (operation === 1) { answer = a * b; prompt = `¿Cuánto es ${a} × ${b}?`; }
    else if (operation === 2) { answer = (a * b) / 100; prompt = `¿Cuánto es el  ${a}% de ${b * 100}?`; }
    else { answer = a + b * 3; prompt = `Resuelve: ${a} + (${b} × 3)`; }
    explanation = `El resultado correcto es ${answer}.`;
  }

  const candidates = new Set<number>([answer]);
  const offsets = [1, -1, 2, -2, 3, -3, 5, -5, 10, -10];
  for (const offset of shuffle(offsets)) {
    if (candidates.size >= 4) break;
    const candidate = answer + offset;
    if (candidate >= 0) candidates.add(candidate);
  }
  while (candidates.size < 4) candidates.add(answer + candidates.size + 6);
  return { prompt, answer, options: shuffle([...candidates]), explanation };
}

export default function RetoMatematicoPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<Member[]>([]);
  const [familyId, setFamilyId] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [ages, setAges] = useState<Record<string, number>>({});
  const [mode, setMode] = useState<'individual' | 'family'>('individual');
  const [players, setPlayers] = useState<Player[]>([]);
  const [turn, setTurn] = useState(0);
  const [round, setRound] = useState(0);
  const [question, setQuestion] = useState<Question | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [answered, setAnswered] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [stage, setStage] = useState<'setup' | 'playing' | 'finished'>('setup');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const db = createClient();
    const { data: auth } = await db.auth.getUser();
    if (!auth.user) { router.replace('/familia'); return; }
    const { data: own, error: ownError } = await db.from('family_members').select('family_id').eq('auth_user_id', auth.user.id).eq('is_active', true).limit(1).maybeSingle();
    if (ownError || !own) { setError(ownError?.message || 'No encontramos tu perfil familiar.'); setLoading(false); return; }
    setFamilyId(own.family_id);
    const { data: roster, error: rosterError } = await db.from('family_members').select('id,display_name,avatar_emoji,role').eq('family_id', own.family_id).eq('is_active', true).order('created_at');
    if (rosterError) setError(rosterError.message);
    const list = (roster || []) as Member[];
    setMembers(list);
    setSelectedIds(list.map(m => m.id));
    setAges(Object.fromEntries(list.map(m => [m.id, m.role === 'child' ? 8 : 30])));
    setLoading(false);
  }, [router]);

  useEffect(() => { void load(); }, [load]);

  const activePlayer = players[turn];
  const scoreList = useMemo(() => players.map(member => ({ member, score: scores[member.id] || 0 })).sort((a, b) => b.score - a.score), [players, scores]);

  function startGame() {
    const chosen = members.filter(member => selectedIds.includes(member.id)).map(member => ({ ...member, age: ages[member.id] || (member.role === 'child' ? 8 : 30) }));
    if (!chosen.length) { setError('Selecciona al menos un integrante para jugar.'); return; }
    setPlayers(chosen);
    setScores(Object.fromEntries(chosen.map(player => [player.id, 0])));
    setTurn(0); setRound(0); setAnswered(null); setQuestion(makeQuestion(chosen[0].age));
    setNotice('¡Comienza el reto! Lee la operación y elige tu respuesta.'); setError(''); setSaved(false); setStage('playing');
  }

  function chooseAnswer(value: number) {
    if (answered !== null || !question || !activePlayer) return;
    setAnswered(value);
    if (value === question.answer) {
      setScores(prev => ({ ...prev, [activePlayer.id]: (prev[activePlayer.id] || 0) + POINTS_PER_ANSWER }));
      setNotice(`¡Muy bien, ${activePlayer.display_name}! +${POINTS_PER_ANSWER} puntos.`);
    } else {
      setNotice(`¡Buen intento! ${question.explanation}`);
    }
  }

  function nextQuestion() {
    if (answered === null) return;
    if (mode === 'individual') {
      const lastForPlayer = round === QUESTIONS_PER_PLAYER - 1;
      if (lastForPlayer && turn === players.length - 1) { setStage('finished'); setNotice('¡Reto terminado! Revisen sus resultados.'); return; }
      const nextTurn = lastForPlayer ? turn + 1 : turn;
      const nextRound = lastForPlayer ? 0 : round + 1;
      setTurn(nextTurn); setRound(nextRound); setAnswered(null);
      setQuestion(makeQuestion(players[nextTurn].age));
      setNotice(lastForPlayer ? `Ahora comienza ${players[nextTurn].display_name}.` : `Siguiente pregunta para ${players[nextTurn].display_name}.`);
      return;
    }
    if (round === QUESTIONS_PER_PLAYER * players.length - 1) { setStage('finished'); setNotice('¡Reto terminado! Revisen sus resultados.'); return; }
    const nextTurn = (turn + 1) % players.length;
    setTurn(nextTurn); setRound(value => value + 1); setAnswered(null);
    setQuestion(makeQuestion(players[nextTurn].age));
    setNotice(`Turno de ${players[nextTurn].display_name}.`);
  }

  async function saveResults() {
    if (saved || saving) return;
    setSaving(true); setError('');
    const rows = players.filter(player => (scores[player.id] || 0) > 0).map(player => ({ family_id: familyId, member_id: player.id, direction: 'earned' as const, points: scores[player.id], reason: 'JUNTOS Arcade - Reto matemático' }));
    const db = createClient();
    const { error: saveError } = rows.length ? await db.from('point_transactions').insert(rows) : { error: null };
    if (saveError) { setError('Terminó la partida, pero no pudimos guardar los puntos: ' + saveError.message); setSaving(false); return; }
    setSaved(true); setSaving(false); setNotice('¡Puntos guardados en el marcador familiar!');
  }

  function restart() { setStage('setup'); setError(''); setNotice(''); setSaved(false); }

  if (loading) return <main className="grid min-h-screen place-items-center bg-[#fff9f0] p-6"><div className="flex items-center gap-3 rounded-2xl bg-white px-6 py-5 shadow-soft"><LoaderCircle className="animate-spin text-emerald-700"/><span className="font-semibold">Preparando el reto matemático…</span></div></main>;

  return <main className="min-h-screen bg-[#fff9f0] px-4 py-6 text-[#263238] sm:px-8 sm:py-9"><div className="mx-auto max-w-5xl">
    <header className="flex flex-wrap items-center justify-between gap-3"><Link href="/familia/panel" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-emerald-800 shadow-sm"><ArrowLeft size={16}/> Mi familia</Link><span className="inline-flex items-center gap-2 text-sm font-black"><Heart size={16} fill="currentColor" className="text-[#ff8066]"/> JUNTOS</span></header>
    <section className="mt-6 overflow-hidden rounded-[2rem] bg-[#263238] p-6 text-white shadow-soft sm:p-9"><div className="flex flex-wrap items-center justify-between gap-4"><div><span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-emerald-200"><Sparkles size={14}/> JUNTOS ARCADE</span><h1 className="mt-4 text-3xl font-black sm:text-5xl">Reto <span className="text-[#ffd166]">matemático</span></h1><p className="mt-3 max-w-xl text-sm leading-6 text-white/75 sm:text-base">¡Entrena tu mente! Cada integrante recibe operaciones adaptadas a su edad.</p></div><div className="grid h-20 w-20 place-items-center rounded-3xl bg-[#ffd166] text-4xl text-[#263238]"><Brain size={42}/></div></div></section>
    {error && <p role="alert" className="mt-5 rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    {notice && <p role="status" className="mt-5 rounded-2xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">{notice}</p>}

    {stage === 'setup' && <div className="mt-7 grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
      <section className="rounded-3xl bg-white p-5 shadow-soft sm:p-7"><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#DDF4E7] text-emerald-800"><Users/></span><div><h2 className="text-xl font-black">¿Quiénes van a jugar?</h2><p className="text-sm text-slate-500">Selecciona participantes y configura su edad para ajustar la dificultad.</p></div></div>
        <div className="mt-5 space-y-3">{members.map(member => <div key={member.id} className={'rounded-2xl border p-3 '+(selectedIds.includes(member.id) ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200')}><div className="flex items-center gap-3"><button type="button" onClick={() => setSelectedIds(prev => prev.includes(member.id) ? prev.filter(id => id !== member.id) : [...prev, member.id])} className="flex min-w-0 flex-1 items-center gap-3 text-left"><span className="text-2xl">{member.avatar_emoji}</span><span className="min-w-0 flex-1"><strong className="block truncate">{member.display_name}</strong><small className="text-slate-500">{member.role === 'parent' ? 'Adulto' : 'Niño o niña'}</small></span><span className="font-bold text-emerald-700">{selectedIds.includes(member.id) ? '✓' : '+'}</span></button><label className="text-xs font-bold text-slate-600">Edad<select value={ages[member.id] || 8} onChange={event => setAges(prev => ({ ...prev, [member.id]: Number(event.target.value) }))} className="mt-1 block rounded-xl border border-slate-200 bg-white px-2 py-2 text-sm"><option value={4}>4</option><option value={5}>5</option><option value={6}>6</option>{Array.from({length: 8}, (_, i) => <option key={i+7} value={i+7}>{i+7}</option>)}{Array.from({length: 7}, (_, i) => <option key={i+15} value={i+15}>{i+15}</option>)}<option value={25}>25+</option><option value={30}>30+</option><option value={40}>40+</option><option value={50}>50+</option></select></label></div></div>)}</div>
        <div className="mt-6"><h3 className="font-black">Modalidad de juego</h3><div className="mt-3 grid grid-cols-2 gap-3"><button type="button" onClick={() => setMode('individual')} className={'rounded-2xl border-2 p-4 text-left '+(mode === 'individual' ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200')}><span className="text-2xl">👤</span><strong className="mt-2 block">Individual</strong><small className="mt-1 block text-slate-500">Cada participante juega sus 8 preguntas.</small></button><button type="button" onClick={() => setMode('family')} className={'rounded-2xl border-2 p-4 text-left '+(mode === 'family' ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200')}><span className="text-2xl">👨‍👩‍👧‍👦</span><strong className="mt-2 block">Multijugador familiar</strong><small className="mt-1 block text-slate-500">Se alternan pregunta por pregunta; cada uno recibe operaciones de su edad.</small></button></div></div>
        <button onClick={startGame} className="mt-6 w-full rounded-full bg-[#263238] px-5 py-3 font-bold text-white hover:bg-emerald-800">¡Comenzar a jugar! <span aria-hidden="true">→</span></button>
      </section>
      <aside className="space-y-4"><div className="rounded-3xl bg-[#DDF4E7] p-5"><h3 className="font-black">Niveles por edad</h3><div className="mt-3 space-y-3 text-sm"><p><strong>4–6 años · Exploradores</strong><br/>Conteo, sumas y restas hasta 10.</p><p><strong>7–9 años · Aventureros</strong><br/>Sumas, restas, multiplicaciones y divisiones sencillas.</p><p><strong>10–13 años · Genios</strong><br/>Multiplicaciones, divisiones y operaciones combinadas.</p><p><strong>14+ años · Expertos</strong><br/>Potencias, porcentajes y cálculo mental.</p></div></div><div className="rounded-3xl bg-[#FFF0C2] p-5"><div className="flex items-center gap-2"><Trophy className="text-amber-800"/><h3 className="font-black">Puntos</h3></div><p className="mt-2 text-sm text-amber-950/80">Cada respuesta correcta suma {POINTS_PER_ANSWER} puntos. Al finalizar, los puntos se guardan en el perfil familiar.</p></div><div className="rounded-3xl bg-white p-5 shadow-soft"><div className="flex items-center gap-2"><Clock3/><h3 className="font-black">Una partida corta</h3></div><p className="mt-2 text-sm text-slate-500">8 preguntas por persona, sin presión de tiempo. Lo importante es aprender y divertirse.</p></div></aside>
    </div>}

    {stage === 'playing' && activePlayer && question && <div className="mt-7 grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
      <section className="rounded-3xl bg-white p-5 shadow-soft sm:p-8"><div className="flex flex-wrap items-center justify-between gap-3"><span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">{mode === 'individual' ? 'Ronda individual' : 'Turno familiar'}</span><span className="text-sm font-bold text-slate-500">Pregunta {mode === 'family' ? round + 1 : round + 1} de {mode === 'family' ? QUESTIONS_PER_PLAYER * players.length : QUESTIONS_PER_PLAYER}</span></div><div className="mt-5 flex items-center gap-3 rounded-2xl bg-[#DDF4E7] p-4"><span className="text-3xl">{activePlayer.avatar_emoji}</span><div><p className="text-xs font-bold uppercase tracking-wide text-emerald-800">Es el turno de</p><h2 className="text-xl font-black">{activePlayer.display_name}</h2><p className="text-xs text-slate-600">Nivel adaptado para {activePlayer.age} años</p></div></div><div className="mt-7 rounded-3xl bg-[#263238] p-7 text-center text-white"><p className="text-xs font-bold uppercase tracking-widest text-emerald-200">Resuelve el desafío</p><h3 className="mt-4 text-2xl font-black sm:text-3xl">{question.prompt}</h3></div><div className="mt-5 grid grid-cols-2 gap-3">{question.options.map(option => <button key={option} disabled={answered !== null} onClick={() => chooseAnswer(option)} className={'rounded-2xl border-2 p-4 text-xl font-black transition '+(answered === option ? 'border-emerald-600 bg-emerald-100 text-emerald-900' : answered !== null && option === question.answer ? 'border-emerald-600 bg-emerald-50 text-emerald-900' : 'border-slate-200 bg-white hover:border-emerald-400')}>{option}</button>)}</div>{answered !== null && <div className="mt-5 rounded-2xl bg-[#FFF0C2] p-4"><p className="font-black">{answered === question.answer ? '¡Excelente trabajo! 🎉' : '¡Sigue practicando! 💪'}</p><p className="mt-1 text-sm text-amber-950/80">{question.explanation}</p><button onClick={nextQuestion} className="mt-4 w-full rounded-full bg-[#263238] px-5 py-3 font-bold text-white">{round === QUESTIONS_PER_PLAYER - 1 && (mode === 'individual' || turn === players.length - 1) ? 'Ver resultados' : 'Siguiente pregunta →'}</button></div>}</section>
      <aside className="space-y-4"><div className="rounded-3xl bg-white p-5 shadow-soft"><h3 className="font-black">Marcador familiar</h3><div className="mt-4 space-y-3">{scoreList.map(({member, score}) => <div key={member.id} className="flex items-center gap-2"><span className="text-xl">{member.avatar_emoji}</span><span className="min-w-0 flex-1 truncate text-sm font-semibold">{member.display_name}</span><strong className="tabular-nums">{score} pts</strong></div>)}</div></div><div className="rounded-3xl bg-[#DDF4E7] p-5"><p className="text-sm font-bold text-emerald-900">¡Tú puedes!</p><p className="mt-1 text-sm text-slate-600">Piensa con calma. Cada pregunta es una oportunidad para aprender algo nuevo.</p></div></aside>
    </div>}

    {stage === 'finished' && <section className="mt-7 rounded-3xl bg-white p-6 shadow-soft sm:p-9"><div className="text-center"><div className="mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-[#FFF0C2] text-4xl">🏆</div><h2 className="mt-4 text-3xl font-black">¡Reto completado!</h2><p className="mt-2 text-slate-500">Estos son los resultados de la familia.</p></div><div className="mx-auto mt-7 max-w-xl space-y-3">{scoreList.map(({member, score}, index) => <div key={member.id} className="flex items-center gap-4 rounded-2xl bg-[#fff9f0] p-4"><span className="text-2xl">{index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉'}</span><span className="text-2xl">{member.avatar_emoji}</span><span className="min-w-0 flex-1 font-black">{member.display_name}</span><strong className="text-lg tabular-nums">{score} pts</strong></div>)}</div><div className="mx-auto mt-7 flex max-w-xl flex-col gap-3 sm:flex-row"><button onClick={saveResults} disabled={saved || saving} className="flex-1 rounded-full bg-emerald-800 px-5 py-3 font-bold text-white disabled:opacity-60">{saving ? 'Guardando…' : saved ? '✓ Puntos guardados' : 'Guardar puntos familiares'}</button><button onClick={restart} className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 px-5 py-3 font-bold"><RotateCcw size={16}/> Nueva partida</button></div>{saved && <p className="mt-4 text-center text-sm font-semibold text-emerald-800">Los puntos ya aparecen en la sección de recompensas.</p>}</section>}
    <footer className="py-8 text-center text-xs font-semibold text-slate-400">JUNTOS ♥ · EL SECRETO DEL BUEN VIVIR</footer>
  </div></main>;
}

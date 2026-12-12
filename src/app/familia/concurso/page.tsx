'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ArrowLeft, Brain, CheckCircle2, Clock3, Crown, Heart, HelpCircle, LoaderCircle, RotateCcw, ShieldQuestion, Sparkles, Trophy, Users, XCircle } from 'lucide-react';

type Member={id:string;display_name:string;avatar_emoji:string;role:'parent'|'child'};
import { bank, categories, type Category, type Question } from './question-bank';


const icons:Record<Category,string>={'Cultura general':'🧠','Deportes':'⚽','Películas animadas':'🎬','Geografía':'🌎','Banderas':'🚩','Series infantiles':'📺'};
const ladder=[100,200,300,500,1000,2000,4000,8000];
const placementPoints=[40,35,30,25,20,15,10,5];
const letters=['A','B','C','D'];
function shuffle<T>(items:T[]){return [...items].sort(()=>Math.random()-.5);}

export default function GranRetoPage(){
 const router=useRouter();
 const [loading,setLoading]=useState(true);
 const [members,setMembers]=useState<Member[]>([]);
 const [familyId,setFamilyId]=useState('');
 const [selectedIds,setSelectedIds]=useState<string[]>([]);
 const [category,setCategory]=useState<'Todas las categorías'|Category>('Todas las categorías');
 const [gameMode,setGameMode]=useState<'individual'|'group'>('individual');
 const [stage,setStage]=useState<'setup'|'playing'|'finished'>('setup');
 const [players,setPlayers]=useState<Member[]>([]);
 const [turn,setTurn]=useState(0);
 const [questions,setQuestions]=useState<Question[]>([]);
 const [playerQuestionSets,setPlayerQuestionSets]=useState<Record<string,Question[]>>({});
 const [round,setRound]=useState(0);
 const [choice,setChoice]=useState<number|null>(null);
 const [locked,setLocked]=useState(false);
 const [scores,setScores]=useState<Record<string,number>>({});
 const [usedFifty,setUsedFifty]=useState(false);
 const [hiddenOptions,setHiddenOptions]=useState<number[]>([]);
 const [usedHelp,setUsedHelp]=useState(false);
 const [helpOpen,setHelpOpen]=useState(false);
 const [notice,setNotice]=useState('');
 const [error,setError]=useState('');
 const [saving,setSaving]=useState(false);
 const [saved,setSaved]=useState(false);

 const load=useCallback(async()=>{
  setLoading(true);const db=createClient();const {data:auth}=await db.auth.getUser();
  if(!auth.user){router.replace('/familia');return;}
  const {data:own,error:ownError}=await db.from('family_members').select('family_id,role').eq('auth_user_id',auth.user.id).eq('is_active',true).limit(1).maybeSingle();
  if(ownError||!own){setError(ownError?.message||'No encontramos tu perfil familiar.');setLoading(false);return;}
  setFamilyId(own.family_id);
  const {data:roster,error:rosterError}=await db.from('family_members').select('id,display_name,avatar_emoji,role').eq('family_id',own.family_id).eq('is_active',true).order('created_at');
  if(rosterError){setError(rosterError.message);setLoading(false);return;}
  const list=(roster||[]) as Member[];setMembers(list);setSelectedIds(list.map(m=>m.id));setLoading(false);
 },[router]);
 useEffect(()=>{void load();},[load]);

 const activePlayer=players[turn];
 const activeQuestions=gameMode==='individual'?(playerQuestionSets[activePlayer?.id||'']||[]):questions;
 const current=activeQuestions[round];
 const scoreList=useMemo(()=>players.map(p=>({member:p,score:scores[p.id]||0})).sort((a,b)=>b.score-a.score),[players,scores]);

 function startGame(){
  const chosen=members.filter(m=>selectedIds.includes(m.id));
  if(!chosen.length){setError('Selecciona al menos un integrante para jugar.');return;}
  const pool=bank.filter(q=>category==='Todas las categorías'||q.category===category);
  const neededByDifficulty:Record<number,number>={1:3,2:3,3:2};
  const sets:Record<string,Question[]>={};
  if(gameMode==='individual'){
   for(let difficulty=1;difficulty<=3;difficulty++){
    const available=shuffle(pool.filter(q=>q.difficulty===difficulty));
    const needed=neededByDifficulty[difficulty]*chosen.length;
    if(available.length<needed){
     setError(category==='Todas las categorías'
      ? 'El banco actual no tiene suficientes preguntas distintas para todos. Reduce el número de participantes.'
      : 'Esta categoría no tiene suficientes preguntas distintas para todos. Elige “Todas las categorías” o reduce los participantes.');
     return;
    }
    const allocated=available.slice(0,needed);
    chosen.forEach((player,index)=>{
     const playerQuestions=allocated.slice(index*neededByDifficulty[difficulty],(index+1)*neededByDifficulty[difficulty]);
     sets[player.id]=[...(sets[player.id]||[]),...playerQuestions];
    });
   }
   Object.keys(sets).forEach(id=>{sets[id]=shuffle(sets[id]).sort((a,b)=>a.difficulty-b.difficulty);});
  }
  const groupQuestions:Question[]=[];
  if(gameMode==='group'){
   for(let difficulty=1;difficulty<=3;difficulty++){
    const group=shuffle(pool.filter(q=>q.difficulty===difficulty));
    const needed=neededByDifficulty[difficulty];
    if(group.length<needed){setError('No hay suficientes preguntas para esta categoría.');return;}
    groupQuestions.push(...group.slice(0,needed));
   }
  }
  const finalQuestions=shuffle(groupQuestions).sort((a,b)=>a.difficulty-b.difficulty);
  setPlayers(chosen);setQuestions(finalQuestions);setPlayerQuestionSets(sets);setScores(Object.fromEntries(chosen.map(p=>[p.id,0])));
  setTurn(0);setRound(0);setChoice(null);setLocked(false);setUsedFifty(false);setHiddenOptions([]);setUsedHelp(false);setHelpOpen(false);setNotice('');setError('');setSaved(false);setStage('playing');
 }

 function selectAnswer(index:number){
  if(locked||hiddenOptions.includes(index))return;
  setChoice(index);setLocked(true);
  if(index===current.answer){
   const award=ladder[round];
   if(gameMode==='group'){
    setScores(prev=>Object.fromEntries(players.map(player=>[player.id,(prev[player.id]||0)+award])));
    setNotice('¡Respuesta correcta! El equipo suma '+award.toLocaleString('es-CO')+' puntos.');
   }else{
    setScores(prev=>({...prev,[activePlayer.id]:(prev[activePlayer.id]||0)+award}));
    setNotice('¡Respuesta correcta! +'+award.toLocaleString('es-CO')+' puntos para '+activePlayer.display_name+'.');
   }
  }else{
   setNotice('Esta vez no era esa respuesta. '+current.explanation);
  }
 }

 function useFifty(){
  if(usedFifty||locked)return;
  const wrong=shuffle([0,1,2,3].filter(i=>i!==current.answer)).slice(0,2);
  setHiddenOptions(wrong);setUsedFifty(true);
 }
 function useFamilyHelp(){
  if(usedHelp||locked)return;
  setUsedHelp(true);setHelpOpen(true);
 }

 function nextStep(){
  if(!locked)return;
  if(gameMode==='individual' && round===activeQuestions.length-1){
   if(turn<players.length-1){
    setTurn(v=>v+1);setRound(0);setChoice(null);setLocked(false);setHiddenOptions([]);
    setUsedFifty(false);setUsedHelp(false);setHelpOpen(false);
    setNotice('¡Terminó la ronda de '+activePlayer.display_name+'! Ahora comienza '+players[turn+1].display_name+'.');
    return;
   }
   setStage('finished');return;
  }
  if(gameMode==='group' && round===questions.length-1){setStage('finished');return;}
  setRound(v=>v+1);
  if(gameMode==='group')setTurn(v=>(v+1)%players.length);
  setChoice(null);setLocked(false);setHiddenOptions([]);setHelpOpen(false);setNotice('');
 }

 async function saveResults(){
  if(saved||saving)return;
  setSaving(true);setError('');
  const ranked=[...players].sort((a,b)=>(scores[b.id]||0)-(scores[a.id]||0));
  const rows=players.map(player=>{
   const rank=gameMode==='group'?0:ranked.findIndex(p=>(scores[p.id]||0)===(scores[player.id]||0));
   const points=placementPoints[Math.min(rank,placementPoints.length-1)];
   return {family_id:familyId,member_id:player.id,direction:'earned' as const,points,reason:gameMode==='individual'?'Gran reto millonario - posición '+(rank+1):'Gran reto millonario - equipo completo'};
  });
  if(rows.length){
   const db=createClient();const {error:saveError}=await db.from('point_transactions').insert(rows);
   if(saveError){setError('La partida terminó, pero no pudimos guardar los puntos: '+saveError.message);setSaving(false);return;}
  }
  setSaved(true);setSaving(false);setNotice('¡Resultados guardados en el marcador familiar!');
 }

 function restart(){setStage('setup');setError('');setNotice('');setSaved(false);}

 if(loading)return <main className="grid min-h-screen place-items-center bg-[#fff9f0] p-6"><div className="flex items-center gap-3 rounded-2xl bg-white px-6 py-5 shadow-soft"><LoaderCircle className="animate-spin text-emerald-700"/><span className="font-semibold">Preparando el concurso…</span></div></main>;

 return <main className="min-h-screen bg-[#fff9f0] px-4 py-6 text-[#263238] sm:px-8 sm:py-9"><div className="mx-auto max-w-5xl">
  <header className="flex flex-wrap items-center justify-between gap-3"><Link href="/familia/panel" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-emerald-800 shadow-sm"><ArrowLeft size={16}/> Mi familia</Link><span className="inline-flex items-center gap-2 text-sm font-black"><Heart size={16} fill="currentColor" className="text-[#ff8066]"/> JUNTOS</span></header>

  <section className="mt-6 overflow-hidden rounded-[2rem] bg-[#263238] p-6 text-white shadow-soft sm:p-9"><div className="flex flex-wrap items-center justify-between gap-4"><div><span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-emerald-200"><Sparkles size={14}/> Concurso familiar</span><h1 className="mt-4 text-3xl font-black sm:text-5xl">El gran reto <span className="text-[#ffd166]">millonario</span></h1><p className="mt-3 max-w-xl text-sm leading-6 text-white/75 sm:text-base">Seis temas, ocho preguntas y un equipo familiar. ¡Piensen, conversen y celebren cada acierto!</p></div><div className="grid h-20 w-20 place-items-center rounded-3xl bg-[#ffd166] text-4xl text-[#263238]"><Trophy size={42}/></div></div></section>

  {error&&<p role="alert" className="mt-5 rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
  {notice&&<p role="status" className="mt-5 rounded-2xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">{notice}</p>}

  {stage==='setup'&&<div className="mt-7 grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
   <section className="rounded-3xl bg-white p-5 shadow-soft sm:p-7"><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#DDF4E7] text-emerald-800"><Users/></span><div><h2 className="text-xl font-black">¿Quiénes van a jugar?</h2><p className="text-sm text-slate-500">Selecciona los integrantes y respeta el turno de cada uno.</p></div></div>
    <div className="mt-5 grid gap-2 sm:grid-cols-2">{members.map(m=><button key={m.id} onClick={()=>setSelectedIds(prev=>prev.includes(m.id)?prev.filter(id=>id!==m.id):[...prev,m.id])} className={'flex items-center gap-3 rounded-2xl border p-3 text-left '+(selectedIds.includes(m.id)?'border-emerald-600 bg-emerald-50':'border-slate-200')}><span className="text-2xl">{m.avatar_emoji}</span><span className="min-w-0 flex-1"><strong className="block truncate">{m.display_name}</strong><small className="text-slate-500">{m.role==='parent'?'Adulto':'Niño o niña'}</small></span><span className="font-bold text-emerald-700">{selectedIds.includes(m.id)?'✓':'+'}</span></button>)}</div>
    <div className="mt-6"><h3 className="font-black">¿Cómo quieren jugar?</h3><p className="mt-1 text-sm text-slate-500">Elige si cada persona tendrá su propia ronda o si responderán en equipo.</p><div className="mt-3 grid grid-cols-2 gap-3"><button type="button" onClick={()=>setGameMode('individual')} className={'rounded-2xl border-2 p-4 text-left '+(gameMode==='individual'?'border-emerald-600 bg-emerald-50':'border-slate-200')}><span className="text-2xl">👤</span><strong className="mt-2 block">Individual</strong><small className="mt-1 block text-slate-500">Cada participante responde sus 8 preguntas y luego sigue el próximo.</small></button><button type="button" onClick={()=>setGameMode('group')} className={'rounded-2xl border-2 p-4 text-left '+(gameMode==='group'?'border-emerald-600 bg-emerald-50':'border-slate-200')}><span className="text-2xl">👨‍👩‍👧‍👦</span><strong className="mt-2 block">En grupo</strong><small className="mt-1 block text-slate-500">Todos colaboran y se turnan pregunta por pregunta.</small></button></div></div>
    <div className="mt-6"><h3 className="font-black">Elige la categoría</h3><p className="mt-1 text-sm text-slate-500">Puedes mezclar los seis temas o concentrarte en uno.</p><div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3"><button onClick={()=>setCategory('Todas las categorías')} className={'rounded-2xl border p-3 text-sm font-bold '+(category==='Todas las categorías'?'border-emerald-600 bg-emerald-50':'border-slate-200')}>🌟 Todas</button>{categories.map(c=><button key={c} onClick={()=>setCategory(c)} className={'rounded-2xl border p-3 text-left text-sm font-bold '+(category===c?'border-emerald-600 bg-emerald-50':'border-slate-200')}>{icons[c]} <span className="block mt-1">{c}</span></button>)}</div></div>
    <button onClick={startGame} className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#263238] px-6 py-4 font-black text-white shadow-soft hover:bg-emerald-800"><Crown size={19}/> ¡Comenzar concurso!</button>
   </section>
   <aside className="space-y-4"><div className="rounded-3xl bg-[#FFF0C2] p-6"><h3 className="text-lg font-black">Cómo se juega</h3><ul className="mt-3 space-y-3 text-sm leading-6 text-amber-950/85"><li>1. En modo individual, cada persona completa su propia ronda de ocho preguntas.</li><li>2. En modo grupo, todos colaboran y responden por turnos.</li><li>3. Al finalizar, los puntos se asignan según la posición: 40, 35, 30, 25, 20, 15, 10 o 5.</li><li>4. Al terminar, pueden guardar los resultados en el marcador familiar.</li></ul></div><div className="rounded-3xl bg-[#DDF4E7] p-6"><h3 className="font-black">Temas disponibles</h3><div className="mt-3 grid grid-cols-2 gap-3">{categories.map(c=><div key={c} className="flex items-center gap-2 text-sm font-semibold"><span>{icons[c]}</span>{c}</div>)}</div></div><div className="rounded-3xl bg-white p-6 shadow-soft"><div className="flex items-center gap-3"><ShieldQuestion className="text-emerald-700"/><div><h3 className="font-black">Comodines</h3><p className="text-sm text-slate-500">Una ayuda de cada tipo por partida.</p></div></div><p className="mt-3 text-sm leading-6 text-slate-600">50/50 elimina dos opciones incorrectas y “Ayuda familiar” permite conversar antes de responder.</p></div></aside>
  </div>}

  {stage==='playing'&&(!current||!activePlayer)&&<section className="mt-7 rounded-3xl bg-white p-6 text-center shadow-soft"><h2 className="text-xl font-black">No pudimos cargar la siguiente pregunta</h2><p className="mt-2 text-sm text-slate-600">La partida quedó en un estado incompleto. Reinicia la partida para volver a seleccionar los participantes y continuar.</p><button onClick={restart} className="mt-5 rounded-full bg-[#263238] px-6 py-3 font-bold text-white">Volver a configurar el concurso</button></section>}
  {stage==='playing'&&current&&activePlayer&&<div className="mt-7 grid gap-5 lg:grid-cols-[1fr_300px]">
   <section className="rounded-3xl bg-white p-5 shadow-soft sm:p-7">
    <div className="flex flex-wrap items-center justify-between gap-3"><span className="rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-bold text-emerald-800">Pregunta {round+1} de 8 {gameMode==='individual'?'· Ronda '+(turn+1)+' de '+players.length:''}</span><span className="rounded-full bg-[#FFF0C2] px-3 py-1.5 text-sm font-black text-amber-900">Valor de la respuesta: {ladder[round].toLocaleString('es-CO')} pts</span></div>
    <div className="mt-5 rounded-2xl bg-[#263238] p-5 text-white sm:p-7"><div className="flex items-center gap-2 text-sm font-bold text-emerald-200">{icons[current.category]} {current.category} · {current.difficulty===1?'Fácil':current.difficulty===2?'Intermedio':'Difícil'}</div><h2 className="mt-4 text-xl font-black leading-snug sm:text-2xl">{current.prompt}</h2></div>
    <div className="mt-5 grid gap-3 sm:grid-cols-2">{current.options.map((option,i)=><button key={i} disabled={locked||hiddenOptions.includes(i)} onClick={()=>selectAnswer(i)} className={'flex min-h-16 items-center gap-3 rounded-2xl border-2 p-4 text-left font-bold transition '+(hiddenOptions.includes(i)?'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300':locked&&i===current.answer?'border-emerald-500 bg-emerald-50 text-emerald-900':locked&&i===choice?'border-red-400 bg-red-50 text-red-900':'border-slate-200 hover:border-emerald-500 hover:bg-emerald-50')}><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-100 text-sm">{letters[i]}</span><span>{hiddenOptions.includes(i)?'Opción eliminada':option}</span>{locked&&i===current.answer&&<CheckCircle2 className="ml-auto shrink-0 text-emerald-700"/>}{locked&&i===choice&&i!==current.answer&&<XCircle className="ml-auto shrink-0 text-red-600"/>}</button>)}</div>
    {!locked&&<div className="mt-5 flex flex-wrap gap-2"><button disabled={usedFifty} onClick={useFifty} className="rounded-full border border-slate-200 px-4 py-2 text-sm font-bold disabled:opacity-40">50/50 {usedFifty?'✓':''}</button><button disabled={usedHelp} onClick={useFamilyHelp} className="rounded-full border border-slate-200 px-4 py-2 text-sm font-bold disabled:opacity-40">Ayuda familiar {usedHelp?'✓':''}</button></div>}
    {helpOpen&&!locked&&<div className="mt-3 rounded-2xl bg-[#FFF0C2] p-4 text-sm text-amber-950"><strong>¡Consulten en familia!</strong> Tienen un momento para debatir. Cuando estén listos, el jugador de turno elige su respuesta.</div>}
    {locked&&<div className="mt-5 rounded-2xl bg-slate-50 p-4"><p className="font-bold">{choice===current.answer?'¡Muy bien! 🎉':'¡Vamos por la siguiente! 💪'}</p><p className="mt-1 text-sm leading-6 text-slate-600">{current.explanation}</p><button onClick={nextStep} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#263238] px-5 py-3 font-bold text-white">{round===7?(gameMode==='individual'&&turn<players.length-1?'Terminar mi ronda':'Ver resultados'):(gameMode==='individual'?'Siguiente pregunta':'Siguiente turno')} →</button></div>}
   </section>
   <aside className="space-y-4"><div className="rounded-3xl bg-[#DDF4E7] p-5"><p className="text-xs font-black uppercase tracking-wider text-emerald-800">{gameMode==='individual'?'Ronda individual':'Turno del grupo'}</p><div className="mt-3 flex items-center gap-3"><span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-3xl">{activePlayer.avatar_emoji}</span><div><h3 className="text-xl font-black">{activePlayer.display_name}</h3><p className="text-sm text-slate-600">{gameMode==='individual'?'Tu ronda · 8 preguntas':'¡El equipo juega unido!'}</p></div></div></div><div className="rounded-3xl bg-white p-5 shadow-soft"><h3 className="font-black">Marcador de la partida</h3><div className="mt-3 space-y-3">{scoreList.map(({member,score})=><div key={member.id} className="flex items-center gap-2"><span>{member.avatar_emoji}</span><span className="min-w-0 flex-1 truncate text-sm font-semibold">{member.display_name}</span><strong className="text-sm tabular-nums">{score.toLocaleString('es-CO')}</strong></div>)}</div></div><div className="rounded-3xl bg-[#FFF0C2] p-5"><h3 className="font-black">Puntos por posición final</h3><div className="mt-3 space-y-1">{placementPoints.map((v,i)=><div key={v} className="flex justify-between rounded-lg bg-white/70 px-3 py-1.5 text-sm text-amber-950/80"><span>{i+1}° lugar</span><strong>{v} pts</strong></div>)}</div></div></aside>
  </div>}

  {stage==='finished'&&<section className="mt-7 rounded-3xl bg-white p-6 shadow-soft sm:p-9"><div className="text-center"><div className="mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-[#FFF0C2] text-4xl">🏆</div><h2 className="mt-4 text-3xl font-black">{gameMode==='individual'?'¡Todos completaron su ronda!':'¡Terminó el concurso!'}</h2><p className="mt-2 text-slate-500">{gameMode==='individual'?'Estas son las puntuaciones de las rondas individuales.':'Todos sumaron puntos colaborando en equipo.'}</p></div><div className="mx-auto mt-7 max-w-xl space-y-3">{scoreList.map(({member,score},i)=><div key={member.id} className="flex items-center gap-4 rounded-2xl bg-[#fff9f0] p-4"><span className="text-2xl">{i===0?'🥇':i===1?'🥈':i===2?'🥉':'⭐'}</span><span className="text-2xl">{member.avatar_emoji}</span><span className="min-w-0 flex-1 font-black">{member.display_name}</span><strong className="text-lg tabular-nums">{score.toLocaleString('es-CO')} pts</strong></div>)}</div><p className="mt-4 text-center text-sm font-semibold text-emerald-800">{gameMode==='individual'?'Los puntos del concurso se asignan por posición final.':'En modalidad grupal, cada integrante recibe 40 puntos por el resultado del equipo.'}</p><div className="mx-auto mt-7 flex max-w-xl flex-col gap-3 sm:flex-row"><button onClick={saveResults} disabled={saved||saving} className="flex-1 rounded-full bg-emerald-800 px-5 py-3 font-bold text-white disabled:opacity-60">{saving?'Guardando…':saved?'✓ Puntos guardados':'Guardar puntos familiares'}</button><button onClick={restart} className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 px-5 py-3 font-bold"><RotateCcw size={16}/> Nueva partida</button></div>{saved&&<p className="mt-4 text-center text-sm font-semibold text-emerald-800">Los puntos ya aparecen en la sección de recompensas.</p>}</section>}
  <footer className="py-8 text-center text-xs font-semibold text-slate-400">JUNTOS ♥ · EL SECRETO DEL BUEN VIVIR</footer>
 </div></main>;
}

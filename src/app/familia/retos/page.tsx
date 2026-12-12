'use client';
import { FormEvent,useCallback,useEffect,useMemo,useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ArrowLeft,CalendarDays,CheckCircle2,Clock3,Heart,LoaderCircle,Plus,Sparkles,Star,Trophy,Users } from 'lucide-react';

type Member={id:string;display_name:string;role:'parent'|'child';avatar_emoji:string};
type Assignment={id:string;challenge_id:string;assigned_for:string;title:string;description:string;category:string;duration_minutes:number;points:number};
type Completion={id:string;assignment_id:string;member_id:string;completed_at:string};
type PointRow={member_id:string;direction:'earned'|'redeemed'|'adjustment';points:number};
const categories=['Conexión familiar','Creatividad','Movimiento','Amabilidad','Aprendizaje','Hogar'];
const ideas=[
{title:'El detective familiar',description:'Cada persona cuenta tres cosas sobre sí misma: dos verdaderas y una inventada. ¡Los demás deben descubrir la mentira!',category:categories[0],minutes:15,points:20},
{title:'Misión abrazo',description:'Regálale a cada integrante un abrazo y dile algo que agradeces de esa persona.',category:categories[3],minutes:10,points:15},
{title:'Construcción en equipo',description:'Construyan juntos una torre, una casa o una figura usando objetos seguros que tengan en casa.',category:categories[1],minutes:20,points:25},
{title:'Baile congelado',description:'Pongan una canción, bailen y quédense quietos cuando la música se detenga.',category:categories[2],minutes:15,points:20},
{title:'Cuento compartido',description:'Inventen una historia entre todos. Cada integrante agrega una frase para continuar la aventura.',category:categories[4],minutes:15,points:20},
{title:'Ayudantes por un día',description:'Elijan una pequeña tarea del hogar y complétenla juntos como equipo.',category:categories[5],minutes:15,points:15},
{title:'Foto para el álbum familiar',description:'Tómense una fotografía juntos, entren al Álbum de recuerdos de JUNTOS y guárdenla con un título y una pequeña historia de ese momento.',category:'Recuerdos',minutes:10,points:20},
{title:"La entrevista curiosa",description:"Por turnos, cada persona entrevista a otra con tres preguntas divertidas y luego comparte algo nuevo que descubrió.",category:"Conexión familiar",minutes:15,points:20},
{title:"El agradecimiento secreto",description:"Cada integrante escribe o dibuja una nota de agradecimiento para alguien de la familia y se la entrega como sorpresa.",category:"Amabilidad",minutes:15,points:20},
{title:"Búsqueda del tesoro",description:"Escondan un objeto seguro y den pistas por turnos para que los demás lo encuentren.",category:"Creatividad",minutes:20,points:25},
{title:"Olimpiadas de sala",description:"Inventen tres pruebas sencillas y seguras, como equilibrio, lanzar medias a una cesta o caminar como animales.",category:"Movimiento",minutes:20,points:25},
{title:"Cocineros en equipo",description:"Preparen juntos una merienda sencilla. Cada persona tendrá una tarea segura según su edad.",category:"Hogar",minutes:25,points:25},
{title:"Palabra nueva del día",description:"Aprendan una palabra nueva, expliquen qué significa y cada uno invente una frase para usarla.",category:"Aprendizaje",minutes:10,points:15},
{title:"Dibujo a ciegas",description:"Dibujen un objeto sin mirar el papel y después compartan sus obras y las historias detrás de ellas.",category:"Creatividad",minutes:15,points:20},
{title:"El guía y el explorador",description:"En un espacio despejado, guíen a un familiar con instrucciones sencillas para llegar a un objeto, sin correr y con cuidado.",category:"Conexión familiar",minutes:10,points:15},
{title:"Cadena de cumplidos",description:"En ronda, cada persona dice algo que admira o valora de quien tiene a su lado.",category:"Amabilidad",minutes:10,points:15},
{title:"Detectives de la naturaleza",description:"Observen desde un lugar seguro plantas, nubes o aves y dibujen o nombren cinco detalles que normalmente pasan inadvertidos.",category:"Aprendizaje",minutes:20,points:20},
{title:"Inventores recicladores",description:"Usen cajas o materiales limpios reutilizables para crear un objeto imaginario y expliquen para qué serviría.",category:"Creatividad",minutes:25,points:25},
{title:"Estiramiento en familia",description:"Hagan una pausa activa con movimientos suaves y estiramientos cómodos para cada integrante, sin forzar el cuerpo.",category:"Movimiento",minutes:10,points:15},
{title:"Orden relámpago musical",description:"Pongan una canción y organicen juntos un pequeño espacio antes de que termine. Cada quien elige una tarea sencilla.",category:"Hogar",minutes:15,points:20},
];
function todayLocal(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}

export default function DailyChallengesPage(){
 const router=useRouter();
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[familyId,setFamilyId]=useState('');
 const [members,setMembers]=useState<Member[]>([]),[assignments,setAssignments]=useState<Assignment[]>([]),[completions,setCompletions]=useState<Completion[]>([]),[points,setPoints]=useState<PointRow[]>([]);
 const [showForm,setShowForm]=useState(false),[idea,setIdea]=useState(0),[title,setTitle]=useState(ideas[0].title),[description,setDescription]=useState(ideas[0].description),[category,setCategory]=useState(ideas[0].category),[duration,setDuration]=useState('15'),[rewardPoints,setRewardPoints]=useState('20'),[assignedFor,setAssignedFor]=useState(todayLocal());
 const [error,setError]=useState(''),[notice,setNotice]=useState('');
 const loadData=useCallback(async()=>{
  setLoading(true);setError('');
  const db=createClient();const {data:auth,error:authErr}=await db.auth.getUser();
  if(authErr||!auth.user){router.replace('/familia');return;}
  const {data:own,error:ownErr}=await db.from('family_members').select('family_id,role').eq('auth_user_id',auth.user.id).eq('is_active',true).limit(1).maybeSingle();
  if(ownErr||!own){setError(ownErr?.message||'No encontramos tu perfil familiar.');setLoading(false);return;}
  if(own.role!=='parent'){setError('Solo los adultos administradores pueden gestionar los retos.');setLoading(false);return;}
  const fid=own.family_id as string;setFamilyId(fid);
  const since=new Date();since.setDate(since.getDate()-13);const sinceStr=[since.getFullYear(),String(since.getMonth()+1).padStart(2,'0'),String(since.getDate()).padStart(2,'0')].join('-');
  const [roster,assns,pts]=await Promise.all([
   db.from('family_members').select('id,display_name,role,avatar_emoji').eq('family_id',fid).eq('is_active',true).order('created_at'),
   db.from('challenge_assignments').select('id,challenge_id,assigned_for').eq('family_id',fid).gte('assigned_for',sinceStr).order('assigned_for',{ascending:false}),
   db.from('point_transactions').select('member_id,direction,points').eq('family_id',fid)
  ]);
  if(roster.error||assns.error||pts.error){setError(roster.error?.message||assns.error?.message||pts.error?.message||'No pudimos cargar los datos.');setLoading(false);return;}
  setMembers((roster.data||[]) as Member[]);setPoints((pts.data||[]) as PointRow[]);
  const ar=assns.data||[],ids=ar.map(x=>x.challenge_id),aids=ar.map(x=>x.id);
  if(ids.length){
   const [chs,done]=await Promise.all([db.from('challenges').select('id,title,description,category,duration_minutes,points').in('id',ids),db.from('challenge_completions').select('id,assignment_id,member_id,completed_at').in('assignment_id',aids)]);
   if(chs.error||done.error){setError(chs.error?.message||done.error?.message||'No pudimos cargar los detalles.');setLoading(false);return;}
   const map=new Map((chs.data||[]).map(x=>[x.id,x]));
   setAssignments(ar.flatMap(a=>{const c=map.get(a.challenge_id);return c?[{id:a.id,challenge_id:a.challenge_id,assigned_for:a.assigned_for,title:c.title,description:c.description,category:c.category,duration_minutes:c.duration_minutes,points:c.points}]:[];}));
   setCompletions((done.data||[]) as Completion[]);
  }else{setAssignments([]);setCompletions([]);}
  setLoading(false);
 },[router]);
 useEffect(()=>{void loadData();},[loadData]);
 const today=todayLocal();
 const todayAssignments=useMemo(()=>assignments.filter(a=>a.assigned_for===today),[assignments,today]);
 const score=useMemo(()=>{const m=new Map<string,number>();points.forEach(p=>m.set(p.member_id,(m.get(p.member_id)||0)+(p.direction==='earned'?p.points:p.direction==='redeemed'?-p.points:0)));return m;},[points]);
 function chooseIdea(i:number){const v=ideas[i];setIdea(i);setTitle(v.title);setDescription(v.description);setCategory(v.category);setDuration(String(v.minutes));setRewardPoints(String(v.points));}
 async function createAssignment(e:FormEvent<HTMLFormElement>){e.preventDefault();setSaving(true);setError('');setNotice('');const db=createClient();const {error:e1}=await db.rpc('create_family_challenge_assignment',{p_title:title.trim(),p_description:description.trim(),p_category:category,p_duration_minutes:Number(duration),p_points:Number(rewardPoints),p_assigned_for:assignedFor});if(e1){setError(e1.message);setSaving(false);return;}setShowForm(false);setNotice('¡Reto asignado a toda la familia!');setSaving(false);await loadData();}
 async function markDone(assignmentId:string,memberId:string){setSaving(true);setError('');setNotice('');const db=createClient();const {data,error:e1}=await db.rpc('complete_family_challenge',{p_assignment_id:assignmentId,p_member_id:memberId,p_note:null});if(e1){setError(e1.message);setSaving(false);return;}setNotice(data?'¡Reto completado! Los puntos se sumaron al integrante.':'Este reto ya estaba registrado para ese integrante.');setSaving(false);await loadData();}
 if(loading)return <main className="grid min-h-screen place-items-center bg-[#fff9f0] p-6"><div className="flex items-center gap-3 rounded-2xl bg-white px-6 py-5 shadow-soft"><LoaderCircle className="animate-spin text-emerald-700"/><span className="font-semibold">Cargando retos familiares…</span></div></main>;
 return <main className="min-h-screen bg-[#fff9f0] px-4 py-6 text-[#263238] sm:px-8 sm:py-9"><div className="mx-auto max-w-5xl">
  <header className="flex flex-wrap items-center justify-between gap-3"><Link href="/familia/panel" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-emerald-800 shadow-sm"><ArrowLeft size={16}/> Volver a mi familia</Link><span className="inline-flex items-center gap-2 text-sm font-black"><Heart size={17} fill="currentColor" className="text-[#ff8066]"/> JUNTOS</span></header>
  <section className="mt-7 rounded-[2rem] bg-[#DDF4E7] p-6 shadow-soft sm:p-9"><span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 text-xs font-bold text-emerald-800"><Sparkles size={13}/> Pequeños retos, grandes momentos</span><div className="mt-4 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl font-black sm:text-4xl">Retos diarios</h1><p className="mt-2 max-w-xl text-sm leading-6 text-slate-700 sm:text-base">Actividades sencillas para conversar, jugar y compartir tiempo de calidad sin pantallas.</p></div><div className="rounded-2xl bg-white/80 px-4 py-3"><p className="text-xs font-bold text-slate-500">HOY</p><p className="mt-1 text-lg font-black">{new Date().toLocaleDateString('es-CO',{day:'numeric',month:'long'})}</p></div></div></section>
  <section className="mt-8"><div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-black uppercase tracking-[.16em] text-[#ff8066]">La misión de hoy</p><h2 className="mt-1 text-2xl font-black sm:text-3xl">Nuestro reto familiar</h2></div><button onClick={()=>{setShowForm(v=>!v);setError('');setNotice('');}} className="inline-flex items-center gap-2 rounded-full bg-[#263238] px-5 py-3 text-sm font-bold text-white shadow-soft hover:bg-emerald-800"><Plus size={17}/>{showForm?'Cerrar':'Crear reto'}</button></div>
  {error&&<p role="alert" className="mb-4 rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}{notice&&<p role="status" className="mb-4 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}
  {showForm&&<form onSubmit={createAssignment} className="mb-6 rounded-3xl bg-white p-5 shadow-soft sm:p-6"><h3 className="text-lg font-black">Preparar una nueva misión</h3><p className="mt-1 text-sm text-slate-500">El reto estará disponible para todos los integrantes activos.</p>
   <p className="mt-4 text-sm font-bold">Ideas para empezar</p><div className="mt-2 grid gap-2 sm:grid-cols-2">{ideas.map((v,i)=><button key={v.title} type="button" onClick={()=>chooseIdea(i)} className={`rounded-2xl border p-3 text-left text-sm ${idea===i?'border-emerald-600 bg-emerald-50':'border-slate-200 bg-white'}`}><strong className="block">{v.title}</strong><span className="mt-1 block text-xs text-slate-500">{v.minutes} min · {v.points} puntos</span></button>)}</div>
   <label className="mt-4 block text-sm font-bold">Nombre del reto<input required minLength={3} maxLength={100} value={title} onChange={e=>setTitle(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-emerald-600"/></label>
   <label className="mt-4 block text-sm font-bold">¿Qué haremos?<textarea required minLength={3} maxLength={500} rows={3} value={description} onChange={e=>setDescription(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-emerald-600"/></label>
   <div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="block text-sm font-bold">Categoría<select value={category} onChange={e=>setCategory(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3">{categories.map(x=><option key={x}>{x}</option>)}</select></label><label className="block text-sm font-bold">Fecha<input type="date" required value={assignedFor} onChange={e=>setAssignedFor(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"/></label><label className="block text-sm font-bold">Duración (minutos)<input type="number" min="1" max="240" required value={duration} onChange={e=>setDuration(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"/></label><label className="block text-sm font-bold">Puntos al completar<input type="number" min="0" max="1000" required value={rewardPoints} onChange={e=>setRewardPoints(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"/></label></div>
   <button disabled={saving} type="submit" className="mt-5 w-full rounded-full bg-emerald-800 px-5 py-3 font-bold text-white disabled:opacity-60">{saving?'Asignando…':'Asignar reto a la familia'}</button></form>}
  {todayAssignments.length===0?<div className="rounded-3xl bg-white p-8 text-center shadow-soft"><CalendarDays className="mx-auto text-emerald-700" size={36}/><h3 className="mt-3 text-lg font-black">Todavía no hay un reto para hoy</h3><p className="mt-1 text-sm text-slate-500">Elijan una misión y conviértanla en un recuerdo familiar.</p><button onClick={()=>{setShowForm(true);chooseIdea(Math.floor(Math.random()*ideas.length));}} className="mt-4 rounded-full bg-[#263238] px-5 py-3 text-sm font-bold text-white">Elegir nuestro primer reto</button></div>:
  <div className="grid gap-4">{todayAssignments.map(a=>{const doneIds=new Set(completions.filter(c=>c.assignment_id===a.id).map(c=>c.member_id));const count=members.filter(m=>doneIds.has(m.id)).length;return <article key={a.id} className="rounded-3xl bg-white p-5 shadow-soft sm:p-7"><div className="flex flex-wrap items-start justify-between gap-3"><div><span className="rounded-full bg-[#FFF0C2] px-3 py-1 text-xs font-bold text-amber-900">{a.category}</span><h3 className="mt-3 text-xl font-black sm:text-2xl">{a.title}</h3></div><span className="rounded-2xl bg-emerald-50 px-3 py-2 text-sm font-black text-emerald-800"><Star size={14} className="mr-1 inline"/> {a.points} puntos</span></div><p className="mt-3 text-sm leading-6 text-slate-600">{a.description}</p><div className="mt-4 flex flex-wrap gap-4 text-xs font-semibold text-slate-500"><span className="inline-flex items-center gap-1"><Clock3 size={14}/>{a.duration_minutes} minutos</span><span className="inline-flex items-center gap-1"><Users size={14}/>{count} de {members.length} completaron</span></div><div className="mt-5 space-y-3">{members.map(m=>{const done=doneIds.has(m.id);return <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#fff9f0] p-3"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-xl">{m.avatar_emoji}</span><div><p className="text-sm font-bold">{m.display_name}</p><p className="text-xs text-slate-500">{m.role==='parent'?'Adulto':'Perfil infantil'} · {score.get(m.id)||0} puntos acumulados</p></div></div>{done?<span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-2 text-xs font-bold text-emerald-800"><CheckCircle2 size={14}/> Completado</span>:<button disabled={saving} onClick={()=>void markDone(a.id,m.id)} className="rounded-full bg-[#263238] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">Marcar completado</button>}</div>})}</div></article>})}</div>}
  </section>
  <section className="mt-8 rounded-3xl bg-[#FFF0C2] p-6"><div className="flex items-start gap-3"><Trophy className="mt-1 text-amber-800" size={24}/><div><h2 className="font-black">Cada pequeño logro cuenta</h2><p className="mt-1 text-sm leading-6 text-amber-950/80">Los puntos reconocen el esfuerzo de compartir, colaborar y crear momentos juntos. ¡Lo importante es disfrutar el camino!</p></div></div></section>
  <section className="mt-8"><h2 className="text-xl font-black">Actividad reciente</h2><div className="mt-3 grid gap-3 sm:grid-cols-2">{assignments.filter(a=>a.assigned_for!==today).slice(0,6).map(a=><div key={a.id} className="rounded-2xl bg-white p-4 shadow-sm"><p className="text-xs font-bold text-slate-400">{new Date(a.assigned_for+'T12:00:00').toLocaleDateString('es-CO',{day:'numeric',month:'long',year:'numeric'})}</p><p className="mt-1 font-bold">{a.title}</p><p className="mt-1 text-xs text-slate-500">{a.points} puntos · {a.duration_minutes} min</p></div>)}</div></section>
  <footer className="py-8 text-center text-xs font-semibold text-slate-400">JUNTOS ♥ · EL SECRETO DEL BUEN VIVIR</footer>
 </div></main>;
}

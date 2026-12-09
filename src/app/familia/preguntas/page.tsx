'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ArrowLeft, Heart, LoaderCircle, MessageCircleHeart, Plus, Shuffle, Sparkles } from 'lucide-react';

type Question = { id: string; prompt: string; category: string; custom?: boolean };
type FamilyMember = { id: string; display_name: string; avatar_emoji: string };
type SavedResponse = { id: string; question_key: string; question_prompt: string; member_id: string; response: string; created_at: string };

const starterQuestions: Question[] = [
  {id:'q1',category:'Conocernos',prompt:'¿Qué es algo que te hace sentir querido por nuestra familia?'},
  {id:'q2',category:'Conocernos',prompt:'¿Qué cualidad admiras de cada persona que está aquí?'},
  {id:'q3',category:'Conocernos',prompt:'¿Qué cosa pequeña puede mejorar tu día?'},
  {id:'q4',category:'Conocernos',prompt:'¿Qué te gustaría que hiciéramos más seguido juntos?'},
  {id:'q5',category:'Conocernos',prompt:'¿En qué momento te sientes más orgulloso de ti?'},
  {id:'q6',category:'Conocernos',prompt:'¿Qué has aprendido de alguien de esta familia?'},
  {id:'q7',category:'Recuerdos',prompt:'¿Cuál es uno de tus recuerdos familiares favoritos?'},
  {id:'q8',category:'Recuerdos',prompt:'¿Qué paseo o viaje te gustaría repetir?'},
  {id:'q9',category:'Recuerdos',prompt:'¿Qué momento divertido recuerdas de cuando eras pequeño?'},
  {id:'q10',category:'Recuerdos',prompt:'¿Qué tradición familiar te gustaría conservar siempre?'},
  {id:'q11',category:'Recuerdos',prompt:'Si pudieras guardar un día en una fotografía, ¿cuál sería?'},
  {id:'q12',category:'Recuerdos',prompt:'¿Qué comida te recuerda a un momento especial en familia?'},
  {id:'q13',category:'Sueños',prompt:'¿Qué lugar del mundo sueñas con conocer?'},
  {id:'q14',category:'Sueños',prompt:'¿Qué te gustaría aprender este año?'},
  {id:'q15',category:'Sueños',prompt:'Si pudiéramos hacer realidad un plan familiar, ¿cuál escogerías?'},
  {id:'q16',category:'Sueños',prompt:'¿Cómo imaginas un día perfecto para nuestra familia?'},
  {id:'q17',category:'Sueños',prompt:'¿Qué sueño te gustaría que apoyáramos entre todos?'},
  {id:'q18',category:'Sueños',prompt:'¿Qué te gustaría construir, crear o inventar?'},
  {id:'q19',category:'Diversión',prompt:'Si nuestra familia tuviera un superpoder, ¿cuál sería?'},
  {id:'q20',category:'Diversión',prompt:'¿Qué personaje de película sería cada integrante de la familia?'},
  {id:'q21',category:'Diversión',prompt:'Si pudiéramos cenar con cualquier personaje, ¿a quién invitarías?'},
  {id:'q22',category:'Diversión',prompt:'¿Qué canción pondrías para que todos bailemos ahora?'},
  {id:'q23',category:'Diversión',prompt:'Si tuvieras que inventar un día festivo familiar, ¿qué celebraríamos?'},
  {id:'q24',category:'Diversión',prompt:'¿Qué nombre divertido le pondrías a nuestro equipo familiar?'},
  {id:'q25',category:'Gratitud',prompt:'¿Qué agradeces de la persona que está a tu derecha?'},
  {id:'q26',category:'Gratitud',prompt:'¿Quién te ayudó recientemente y cómo te hizo sentir?'},
  {id:'q27',category:'Gratitud',prompt:'¿Qué cosa de nuestro hogar te hace sentir feliz?'},
  {id:'q28',category:'Gratitud',prompt:'¿Qué gesto de cariño nunca olvidas?'},
  {id:'q29',category:'Gratitud',prompt:'Di algo bonito que quizá no le dices suficiente a alguien de la familia.'},
  {id:'q30',category:'Gratitud',prompt:'¿Qué fue lo mejor de tu día de hoy?'},
  {id:'q31',category:"Conocernos",prompt:"¿Qué te hace sentir escuchado y comprendido?"},
  {id:'q32',category:"Conocernos",prompt:"¿Qué habilidad te gustaría compartir con los demás?"},
  {id:'q33',category:"Conocernos",prompt:"¿Qué haces para recuperar el ánimo cuando estás cansado?"},
  {id:'q34',category:"Conocernos",prompt:"¿Qué es algo que te gustaría intentar por primera vez?"},
  {id:'q35',category:"Conocernos",prompt:"¿Qué cualidad de tu personalidad te gusta más?"},
  {id:'q36',category:"Conocernos",prompt:"¿Qué te gustaría que hiciéramos cuando alguien necesita ayuda?"},
  {id:'q37',category:"Conocernos",prompt:"¿Qué te hace sentir orgulloso de nuestra familia?"},
  {id:'q38',category:"Conocernos",prompt:"¿Qué cosa te gustaría aprender de otro integrante?"},
  {id:'q39',category:"Conocernos",prompt:"¿Qué te ayuda a tener confianza en ti mismo?"},
  {id:'q40',category:"Conocernos",prompt:"¿Qué significa para ti pasar tiempo de calidad?"},
  {id:'q41',category:"Recuerdos",prompt:"¿Cuál ha sido el paseo más divertido que hemos hecho?"},
  {id:'q42',category:"Recuerdos",prompt:"¿Qué juego recuerdas de cuando eras más pequeño?"},
  {id:'q43',category:"Recuerdos",prompt:"¿Qué celebración familiar te gustaría repetir?"},
  {id:'q44',category:"Recuerdos",prompt:"¿Qué fotografía te hace sonreír cada vez que la ves?"},
  {id:'q45',category:"Recuerdos",prompt:"¿Qué comida te recuerda a una persona especial?"},
  {id:'q46',category:"Recuerdos",prompt:"¿Qué aventura familiar nos hizo trabajar en equipo?"},
  {id:'q47',category:"Recuerdos",prompt:"¿Qué regalo sencillo recuerdas con cariño?"},
  {id:'q48',category:"Recuerdos",prompt:"¿Qué momento cotidiano quisieras guardar para siempre?"},
  {id:'q49',category:"Recuerdos",prompt:"¿Qué lugar que visitamos te sorprendió más?"},
  {id:'q50',category:"Recuerdos",prompt:"¿Qué historia familiar te gusta escuchar una y otra vez?"},
  {id:'q51',category:"Sueños",prompt:"¿Qué lugar de Colombia te gustaría conocer en familia?"},
  {id:'q52',category:"Sueños",prompt:"¿Qué actividad nueva podríamos aprender todos juntos?"},
  {id:'q53',category:"Sueños",prompt:"¿Qué proyecto familiar te gustaría hacer este año?"},
  {id:'q54',category:"Sueños",prompt:"¿Cómo serían unas vacaciones perfectas para ti?"},
  {id:'q55',category:"Sueños",prompt:"¿Qué te gustaría crear con tus propias manos?"},
  {id:'q56',category:"Sueños",prompt:"¿Qué sueño de alguien de la familia quisieras ayudar a cumplir?"},
  {id:'q57',category:"Sueños",prompt:"¿Qué meta pequeña te gustaría alcanzar este mes?"},
  {id:'q58',category:"Sueños",prompt:"¿Qué aventura te gustaría vivir al aire libre?"},
  {id:'q59',category:"Sueños",prompt:"¿Qué te gustaría enseñarles a otras personas?"},
  {id:'q60',category:"Sueños",prompt:"¿Qué tradición nueva podríamos comenzar?"},
  {id:'q61',category:"Diversión",prompt:"Si nuestra familia fuera un equipo de superhéroes, ¿qué poder tendría cada uno?"},
  {id:'q62',category:"Diversión",prompt:"¿Qué nombre le pondrías a un restaurante familiar?"},
  {id:'q63',category:"Diversión",prompt:"Si pudieras inventar un sabor de helado, ¿cuál sería?"},
  {id:'q64',category:"Diversión",prompt:"¿Qué animal sería el mejor compañero para nuestras aventuras?"},
  {id:'q65',category:"Diversión",prompt:"¿Qué concurso divertido podríamos organizar en casa?"},
  {id:'q66',category:"Diversión",prompt:"Si pudiéramos viajar en el tiempo, ¿a dónde iríamos?"},
  {id:'q67',category:"Diversión",prompt:"¿Qué baile inventarías para celebrar algo bueno?"},
  {id:'q68',category:"Diversión",prompt:"¿Qué personaje de cuento invitarías a desayunar?"},
  {id:'q69',category:"Diversión",prompt:"¿Qué juego inventarías para que todos podamos participar?"},
  {id:'q70',category:"Diversión",prompt:"Si nuestra familia tuviera una mascota fantástica, ¿cómo sería?"},
  {id:'q71',category:"Gratitud",prompt:"¿Qué cosa sencilla de hoy agradeces?"},
  {id:'q72',category:"Gratitud",prompt:"¿Qué esfuerzo de alguien de la familia quisieras reconocer?"},
  {id:'q73',category:"Gratitud",prompt:"¿Quién te enseñó algo importante y qué aprendiste?"},
  {id:'q74',category:"Gratitud",prompt:"¿Qué gesto de cariño te alegra el día?"},
  {id:'q75',category:"Gratitud",prompt:"¿Qué oportunidad agradeces tener?"},
  {id:'q76',category:"Gratitud",prompt:"¿Qué es algo de nuestro hogar que valoras mucho?"},
  {id:'q77',category:"Gratitud",prompt:"¿A quién te gustaría darle las gracias hoy?"},
  {id:'q78',category:"Gratitud",prompt:"¿Qué momento difícil te dejó una enseñanza?"},
  {id:'q79',category:"Gratitud",prompt:"¿Qué podemos hacer esta semana para ayudar a alguien?"},
  {id:'q80',category:"Gratitud",prompt:"¿Qué es lo que más valoras de nuestra familia?"},
];

const categories = ['Todas', 'Conocernos', 'Recuerdos', 'Sueños', 'Diversión', 'Gratitud'];

export default function FamilyQuestionsPage() {
  const router = useRouter();
  const [loading,setLoading] = useState(true);
  const [familyId,setFamilyId] = useState('');
  const [isParent,setIsParent] = useState(false);
  const [customQuestions,setCustomQuestions] = useState<Question[]>([]);
  const [members,setMembers] = useState<FamilyMember[]>([]);
  const [savedResponses,setSavedResponses] = useState<SavedResponse[]>([]);
  const [selectedMember,setSelectedMember] = useState('');
  const [responseText,setResponseText] = useState('');
  const [category,setCategory] = useState('Todas');
  const [current,setCurrent] = useState<Question | null>(null);
  const [usedQuestionIds,setUsedQuestionIds] = useState<string[]>([]);
  const [showForm,setShowForm] = useState(false);
  const [newPrompt,setNewPrompt] = useState('');
  const [newCategory,setNewCategory] = useState('Conocernos');
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');

  const loadQuestions = useCallback(async () => {
    setLoading(true); setError('');
    const db=createClient();
    const {data:auth,error:authError}=await db.auth.getUser();
    if(authError||!auth.user){router.replace('/familia');return;}
    const {data:own,error:ownError}=await db.from('family_members').select('family_id,role').eq('auth_user_id',auth.user.id).eq('is_active',true).limit(1).maybeSingle();
    if(ownError||!own){setError(ownError?.message||'No encontramos tu perfil familiar.');setLoading(false);return;}
    setFamilyId(own.family_id);setIsParent(own.role==='parent');
    const [questionsResult,membersResult,responsesResult]=await Promise.all([
      db.from('questions').select('id,prompt,category').eq('family_id',own.family_id).eq('is_active',true).order('created_at',{ascending:false}),
      db.from('family_members').select('id,display_name,avatar_emoji').eq('family_id',own.family_id).eq('is_active',true).order('created_at',{ascending:true}),
      db.from('family_question_responses').select('id,question_key,question_prompt,member_id,response,created_at').eq('family_id',own.family_id).order('created_at',{ascending:false})
    ]);
    if(questionsResult.error||membersResult.error||responsesResult.error){setError(questionsResult.error?.message||membersResult.error?.message||responsesResult.error?.message||'No pudimos cargar las conversaciones.');setLoading(false);return;}
    setCustomQuestions((questionsResult.data||[]).map(q=>({...q,custom:true})));
    const roster=(membersResult.data||[]) as FamilyMember[];
    setMembers(roster);
    setSelectedMember(current=>current||roster[0]?.id||'');
    setSavedResponses((responsesResult.data||[]) as SavedResponse[]);
    setLoading(false);
  },[router]);

  useEffect(()=>{void loadQuestions();},[loadQuestions]);

  const available=useMemo(()=>[...starterQuestions,...customQuestions].filter(q=>category==='Todas'||q.category===category),[category,customQuestions]);

  function drawQuestion(){
    if(!available.length)return;
    let pool=available.filter(q=>!usedQuestionIds.includes(q.id)&&q.id!==current?.id);
    if(!pool.length){
      setUsedQuestionIds([]);
      pool=available.filter(q=>q.id!==current?.id);
      setNotice('¡Han recorrido todas las preguntas de esta categoría! Comenzamos una nueva ronda.');
    } else setNotice('');
    const next=pool[Math.floor(Math.random()*pool.length)];
    setCurrent(next);
    setUsedQuestionIds(prev=>prev.includes(next.id)?prev:[...prev,next.id]);
    setError('');
  }

  const currentResponses=useMemo(()=>current?savedResponses.filter(r=>r.question_key===current.id):[],[current,savedResponses]);

  async function saveResponse(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!current||!selectedMember||!responseText.trim()||saving)return;
    setSaving(true);setError('');setNotice('');
    const db=createClient();
    const {data,error:insertError}=await db.from('family_question_responses').insert({family_id:familyId,question_key:current.id,question_prompt:current.prompt,member_id:selectedMember,response:responseText.trim()}).select('id,question_key,question_prompt,member_id,response,created_at').single();
    if(insertError){setError(insertError.message);setSaving(false);return;}
    setSavedResponses(prev=>[data as SavedResponse,...prev]);
    setResponseText('');setNotice('¡Respuesta guardada en el historial familiar!');setSaving(false);
  }

  async function addQuestion(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!newPrompt.trim()||saving)return;
    setSaving(true);setError('');setNotice('');
    const db=createClient();
    const {data,error:insertError}=await db.from('questions').insert({family_id:familyId,prompt:newPrompt.trim(),category:newCategory,is_active:true}).select('id,prompt,category').single();
    if(insertError){setError(insertError.message);setSaving(false);return;}
    const added={...data,custom:true} as Question;
    setCustomQuestions(prev=>[added,...prev]);setCurrent(added);setCategory('Todas');setNewPrompt('');setShowForm(false);setNotice('¡Pregunta agregada a nuestra colección familiar!');setSaving(false);
  }

  if(loading)return <main className="grid min-h-screen place-items-center bg-[#fff9f0] p-6"><div className="flex items-center gap-3 rounded-2xl bg-white px-6 py-5 shadow-soft"><LoaderCircle className="animate-spin text-emerald-700"/><span className="font-semibold">Preparando nuestras preguntas…</span></div></main>;

  return (
    <main className="min-h-screen bg-[#fff9f0] px-4 py-6 text-[#263238] sm:px-8 sm:py-9">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/familia/panel" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-emerald-800 shadow-sm"><ArrowLeft size={16}/> Volver a mi familia</Link>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/familia/historias" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-rose-800 shadow-sm hover:bg-rose-50">📖 Nuestro libro de historias</Link>
            <span className="inline-flex items-center gap-2 text-sm font-black"><Heart size={16} className="text-[#ff8066]" fill="currentColor"/> JUNTOS</span>
          </div>
        </header>

        <section className="mt-7 rounded-[2rem] bg-[#DDF4E7] p-6 shadow-soft sm:p-9">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 text-xs font-bold text-emerald-800"><MessageCircleHeart size={14}/> Conversaciones que nos acercan</span>
          <h1 className="mt-4 text-3xl font-black sm:text-4xl">Preguntas familiares</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-700 sm:text-base">Una pregunta puede abrir una gran conversación. Tomen turnos, escúchense con cariño y descubran algo nuevo de quienes más quieren.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <div className="rounded-2xl bg-white/80 px-4 py-3"><p className="text-2xl font-black">{starterQuestions.length}</p><p className="text-xs font-semibold text-slate-500">Preguntas para empezar</p></div>
            <div className="rounded-2xl bg-white/80 px-4 py-3"><p className="text-2xl font-black">{customQuestions.length}</p><p className="text-xs font-semibold text-slate-500">Preguntas de la familia</p></div>
          </div>
        </section>

        <section className="mt-8 rounded-[2rem] bg-white p-5 shadow-soft sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="text-xs font-black uppercase tracking-[.16em] text-[#ff8066]">El momento de conversar</p><h2 className="mt-1 text-2xl font-black">¿Qué queremos descubrir hoy?</h2></div>
            <Sparkles className="text-amber-500" size={25}/>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            {categories.map(item=><button key={item} onClick={()=>{setCategory(item);setCurrent(null);setUsedQuestionIds([]);setNotice('');}} className={`rounded-full px-4 py-2 text-sm font-bold transition ${category===item?'bg-[#075f49] text-white':'bg-[#f5f4ee] text-slate-600 hover:bg-emerald-50'}`}>{item}</button>)}
          </div>
          <div className="mt-6 rounded-[1.75rem] bg-[#FFF4D2] px-6 py-10 text-center sm:px-10">
            {current ? <>
              <span className="inline-flex rounded-full bg-white/80 px-3 py-1 text-xs font-bold text-amber-900">{current.category}{current.custom?' · Creada por la familia':''}</span>
              <p className="mx-auto mt-5 max-w-2xl text-2xl font-black leading-snug sm:text-3xl">“{current.prompt}”</p>
              <p className="mt-4 text-sm text-slate-600">Escuchen todas las respuestas. No hay respuestas buenas ni malas.</p>
            </> : <>
              <span className="text-5xl">💬</span>
              <h3 className="mt-4 text-xl font-black">Una pregunta, muchas historias</h3>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">Presionen el botón para descubrir una pregunta y comiencen a conversar.</p>
            </>}
            <button onClick={drawQuestion} disabled={!available.length} className="mt-7 inline-flex items-center justify-center gap-2 rounded-full bg-[#263238] px-7 py-4 text-sm font-black text-white shadow-soft transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"><Shuffle size={17}/>{current?'Otra pregunta':'Descubrir pregunta'}</button>
          </div>
          {current&&<div className="mt-6 rounded-3xl border border-emerald-100 bg-[#f8fcf9] p-5 sm:p-6">
            <div><h3 className="text-lg font-black">Guardar una respuesta</h3><p className="mt-1 text-sm text-slate-600">Elijan quién está respondiendo y escriban lo que quiera compartir.</p></div>
            {isParent ? <form onSubmit={saveResponse} className="mt-4 grid gap-3">
              <label className="text-sm font-bold">¿Quién responde?
                <select required value={selectedMember} onChange={e=>setSelectedMember(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 font-normal">
                  {members.map(member=><option key={member.id} value={member.id}>{member.avatar_emoji} {member.display_name}</option>)}
                </select>
              </label>
              <label className="text-sm font-bold">Su respuesta
                <textarea required maxLength={2000} value={responseText} onChange={e=>setResponseText(e.target.value)} placeholder="Escriban aquí lo que respondió…" className="mt-2 min-h-28 w-full rounded-xl border border-slate-200 bg-white p-3 font-normal outline-none focus:border-emerald-600"/>
              </label>
              <div className="flex flex-wrap items-center justify-between gap-3"><span className="text-xs text-slate-500">La respuesta quedará guardada para volver a leerla.</span><button disabled={saving||!responseText.trim()||!selectedMember} className="rounded-full bg-emerald-800 px-6 py-3 text-sm font-bold text-white disabled:opacity-50">{saving?'Guardando…':'Guardar respuesta'}</button></div>
            </form> : <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Un adulto administrador puede registrar las respuestas y asignarlas a cada integrante.</p>}
            <div className="mt-6 border-t border-emerald-100 pt-5">
              <h4 className="font-black">Respuestas guardadas ({currentResponses.length})</h4>
              {currentResponses.length ? <div className="mt-3 grid gap-3">{currentResponses.map(answer=>{const member=members.find(m=>m.id===answer.member_id);return <article key={answer.id} className="rounded-2xl bg-white p-4 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-bold">{member?member.avatar_emoji+' '+member.display_name:'Integrante'}</span><time className="text-xs text-slate-400">{new Date(answer.created_at).toLocaleString('es-CO',{dateStyle:'medium',timeStyle:'short'})}</time></div><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{answer.response}</p></article>;})}</div> : <p className="mt-2 text-sm text-slate-500">Todavía no hay respuestas guardadas para esta pregunta.</p>}
            </div>
          </div>}
          {error&&<p role="alert" className="mt-4 rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
          {notice&&<p role="status" className="mt-4 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}
        </section>

        {isParent&&<section className="mt-6 rounded-[2rem] bg-white p-5 shadow-soft sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-xl font-black">Preguntas creadas por ustedes</h2><p className="mt-1 text-sm text-slate-500">Agreguen preguntas propias para hacerlas parte de sus conversaciones.</p></div>
            <button onClick={()=>setShowForm(v=>!v)} className="inline-flex items-center gap-2 rounded-full bg-[#263238] px-5 py-3 text-sm font-bold text-white"><Plus size={17}/>{showForm?'Cerrar':'Agregar pregunta'}</button>
          </div>
          {showForm&&<form onSubmit={addQuestion} className="mt-5 grid gap-4 rounded-2xl bg-[#f8faf7] p-4 sm:grid-cols-[1fr_190px]">
            <label className="text-sm font-bold">Escribe la pregunta<textarea required maxLength={240} value={newPrompt} onChange={e=>setNewPrompt(e.target.value)} placeholder="¿Qué es lo que más disfrutas hacer en familia?" className="mt-2 min-h-24 w-full rounded-xl border border-slate-200 bg-white p-3 font-normal outline-none focus:border-emerald-600"/></label>
            <div className="flex flex-col gap-4"><label className="text-sm font-bold">Categoría<select value={newCategory} onChange={e=>setNewCategory(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 font-normal">{categories.filter(c=>c!=='Todas').map(c=><option key={c}>{c}</option>)}</select></label><button disabled={saving||!newPrompt.trim()} className="mt-auto rounded-xl bg-emerald-800 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{saving?'Guardando…':'Guardar pregunta'}</button></div>
          </form>}
          {customQuestions.length>0&&<div className="mt-5 grid gap-2 sm:grid-cols-2">{customQuestions.map(q=><div key={q.id} className="rounded-2xl bg-[#fff9f0] p-4"><span className="text-xs font-bold text-emerald-800">{q.category}</span><p className="mt-1 text-sm font-semibold">{q.prompt}</p></div>)}</div>}
        </section>}

        <section className="mt-6 rounded-3xl bg-[#FFF0C2] p-5 sm:p-6">
          <div className="flex items-start gap-3"><span className="text-2xl">❤️</span><div><h2 className="font-black">Un pequeño acuerdo familiar</h2><p className="mt-1 text-sm leading-6 text-amber-950/80">Todos merecen ser escuchados. Podemos pasar una pregunta si no queremos responderla y siempre escuchamos sin burlas ni interrupciones.</p></div></div>
        </section>
      </div>
    </main>
  );
}

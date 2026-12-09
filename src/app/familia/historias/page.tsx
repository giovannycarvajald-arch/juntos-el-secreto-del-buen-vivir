'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ArrowLeft, BookHeart, Search, Users, MessageCircleHeart, LoaderCircle } from 'lucide-react';

type Member = { id: string; display_name: string; avatar_emoji: string };
type Story = { id: string; question_key: string; question_prompt: string; member_id: string; response: string; created_at: string };

export default function FamilyStoriesPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<Member[]>([]);
  const [stories, setStories] = useState<Story[]>([]);
  const [selectedMember, setSelectedMember] = useState('all');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const loadStories = useCallback(async () => {
    setLoading(true);
    setError('');
    const db = createClient();
    const { data: auth, error: authError } = await db.auth.getUser();
    if (authError || !auth.user) { router.replace('/familia'); return; }
    const { data: own, error: ownError } = await db.from('family_members').select('family_id').eq('auth_user_id', auth.user.id).eq('is_active', true).limit(1).maybeSingle();
    if (ownError || !own) { setError(ownError?.message || 'No encontramos tu perfil familiar.'); setLoading(false); return; }
    const [membersResult, storiesResult] = await Promise.all([
      db.from('family_members').select('id,display_name,avatar_emoji').eq('family_id', own.family_id).eq('is_active', true).order('created_at', { ascending: true }),
      db.from('family_question_responses').select('id,question_key,question_prompt,member_id,response,created_at').eq('family_id', own.family_id).order('created_at', { ascending: false })
    ]);
    if (membersResult.error || storiesResult.error) {
      setError(membersResult.error?.message || storiesResult.error?.message || 'No pudimos cargar el libro de historias.');
      setLoading(false);
      return;
    }
    setMembers((membersResult.data || []) as Member[]);
    setStories((storiesResult.data || []) as Story[]);
    setLoading(false);
  }, [router]);

  useEffect(() => { void loadStories(); }, [loadStories]);

  const filteredStories = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('es');
    return stories.filter(story => {
      const memberMatches = selectedMember === 'all' || story.member_id === selectedMember;
      const textMatches = !term || story.question_prompt.toLocaleLowerCase('es').includes(term) || story.response.toLocaleLowerCase('es').includes(term) || (members.find(m => m.id === story.member_id)?.display_name || '').toLocaleLowerCase('es').includes(term);
      return memberMatches && textMatches;
    });
  }, [stories, selectedMember, search, members]);

  const memberName = (id: string) => members.find(member => member.id === id);

  if (loading) return <main className="grid min-h-screen place-items-center bg-[#fff9f0] p-6"><div className="flex items-center gap-3 rounded-2xl bg-white px-6 py-5 shadow-soft"><LoaderCircle className="animate-spin text-emerald-700"/><span className="font-semibold">Abriendo nuestro libro de historias…</span></div></main>;

  return (
    <main className="min-h-screen bg-[#fff9f0] px-4 py-6 text-[#263238] sm:px-8 sm:py-9">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/familia/panel" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-emerald-800 shadow-sm"><ArrowLeft size={16}/> Volver a mi familia</Link>
          <span className="inline-flex items-center gap-2 text-sm font-black"><BookHeart size={17} className="text-[#ff8066]"/> JUNTOS</span>
        </header>

        <section className="mt-7 rounded-[2rem] bg-[#DDF4E7] p-6 shadow-soft sm:p-9">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 text-xs font-bold text-emerald-800"><MessageCircleHeart size={14}/> Lo que vive en nuestras conversaciones</span>
          <h1 className="mt-4 text-3xl font-black sm:text-4xl">Nuestro libro de historias</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-700 sm:text-base">Cada respuesta guarda una idea, un recuerdo o un sueño. Aquí pueden volver a leer lo que cada persona de la familia ha compartido.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <div className="rounded-2xl bg-white/80 px-4 py-3"><p className="text-2xl font-black">{stories.length}</p><p className="text-xs font-semibold text-slate-500">Historias guardadas</p></div>
            <div className="rounded-2xl bg-white/80 px-4 py-3"><p className="text-2xl font-black">{new Set(stories.map(story => story.member_id)).size}</p><p className="text-xs font-semibold text-slate-500">Integrantes que han compartido</p></div>
          </div>
        </section>

        <section className="mt-7 rounded-[2rem] bg-white p-5 shadow-soft sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="text-xs font-black uppercase tracking-[.16em] text-[#ff8066]">Nuestro recuerdo escrito</p><h2 className="mt-1 text-2xl font-black">Todas las respuestas</h2></div>
            <Link href="/familia/preguntas" className="rounded-full bg-[#263238] px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-800">Hacer otra pregunta</Link>
          </div>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <label className="relative flex-1"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar una pregunta, respuesta o persona…" className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-emerald-600"/></label>
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm text-slate-600"><Users size={16}/><select value={selectedMember} onChange={event => setSelectedMember(event.target.value)} className="min-w-36 bg-transparent py-3 font-semibold text-[#263238] outline-none"><option value="all">Toda la familia</option>{members.map(member => <option key={member.id} value={member.id}>{member.display_name}</option>)}</select></label>
          </div>

          {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
          {!error && filteredStories.length ? <div className="mt-6 grid gap-4">{filteredStories.map(story => {
            const member = memberName(story.member_id);
            return <article key={story.id} className="rounded-3xl border border-emerald-100 bg-[#f8fcf9] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm font-bold text-emerald-900">{member?.avatar_emoji || '💚'} {member?.display_name || 'Integrante'}</span>
                <time className="text-xs text-slate-500">{new Date(story.created_at).toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' })}</time>
              </div>
              <p className="mt-4 text-xs font-black uppercase tracking-wider text-amber-800">La pregunta</p>
              <h3 className="mt-1 text-lg font-black leading-snug">“{story.question_prompt}”</h3>
              <div className="mt-4 rounded-2xl bg-white p-4"><p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">{story.response}</p></div>
            </article>;
          })}</div> : !error ? <div className="mt-6 rounded-3xl bg-[#FFF4D2] px-6 py-12 text-center"><span className="text-5xl">📖</span><h3 className="mt-4 text-xl font-black">{stories.length ? 'No encontramos coincidencias' : 'Aquí comienza su historia'}</h3><p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">{stories.length ? 'Prueben con otra palabra o elijan otro integrante.' : 'Cuando guarden respuestas en Preguntas familiares, aparecerán aquí para que puedan volver a leerlas.'}</p><Link href="/familia/preguntas" className="mt-5 inline-flex rounded-full bg-[#263238] px-6 py-3 text-sm font-bold text-white">Ir a preguntas familiares</Link></div> : null}
        </section>
        <p className="mt-6 text-center text-xs text-slate-500">Un lugar para conservar las palabras y recuerdos de quienes más queremos. ❤️</p>
      </div>
    </main>
  );
}

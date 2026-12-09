'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ArrowLeft, Camera, Heart, ImagePlus, LoaderCircle, Star, Trash2, Upload, X } from 'lucide-react';

type Memory = {
  id: string;
  title: string;
  description: string | null;
  photo_path: string | null;
  memory_date: string;
  is_favorite: boolean;
  created_at: string;
  photo_url?: string | null;
};

const MAX_PHOTO_SIZE = 8 * 1024 * 1024;

function localToday() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}

function readableDate(value: string) {
  return new Date(value + 'T12:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function FamilyMemoriesPage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [familyId, setFamilyId] = useState('');
  const [memberId, setMemberId] = useState('');
  const [memories, setMemories] = useState<Memory[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [memoryDate, setMemoryDate] = useState(localToday());
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadMemories = useCallback(async () => {
    setLoading(true);
    setError('');
    const db = createClient();
    const { data: auth, error: authError } = await db.auth.getUser();
    if (authError || !auth.user) {
      router.replace('/familia');
      return;
    }
    const { data: own, error: ownError } = await db.from('family_members')
      .select('id,family_id')
      .eq('auth_user_id', auth.user.id)
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();
    if (ownError || !own) {
      setError(ownError?.message || 'No encontramos tu perfil familiar.');
      setLoading(false);
      return;
    }
    setFamilyId(own.family_id);
    setMemberId(own.id);
    const { data, error: memoriesError } = await db.from('memories')
      .select('id,title,description,photo_path,memory_date,is_favorite,created_at')
      .eq('family_id', own.family_id)
      .order('memory_date', { ascending: false })
      .order('created_at', { ascending: false });
    if (memoriesError) {
      setError(memoriesError.message);
      setLoading(false);
      return;
    }
    const rows = (data || []) as Memory[];
    const withUrls = await Promise.all(rows.map(async memory => {
      if (!memory.photo_path) return { ...memory, photo_url: null };
      const { data: signed } = await db.storage.from('family-memories').createSignedUrl(memory.photo_path, 60 * 60);
      return { ...memory, photo_url: signed?.signedUrl || null };
    }));
    setMemories(withUrls);
    setLoading(false);
  }, [router]);

  useEffect(() => { void loadMemories(); }, [loadMemories]);

  useEffect(() => {
    if (!photo) { setPhotoPreview(''); return; }
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  function choosePhoto(file?: File) {
    setError('');
    if (!file) { setPhoto(null); return; }
    if (!file.type.startsWith('image/')) {
      setError('Selecciona un archivo de imagen.');
      return;
    }
    if (file.size > MAX_PHOTO_SIZE) {
      setError('La foto debe pesar máximo 8 MB.');
      return;
    }
    setPhoto(file);
  }

  async function saveMemory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    setError('');
    setNotice('');
    const db = createClient();
    let photoPath: string | null = null;
    if (photo) {
      const extension = photo.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      photoPath = familyId + '/' + crypto.randomUUID() + '.' + extension;
      const { error: uploadError } = await db.storage.from('family-memories').upload(photoPath, photo, { contentType: photo.type, upsert: false });
      if (uploadError) {
        setError(uploadError.message);
        setSaving(false);
        return;
      }
    }
    const { error: insertError } = await db.from('memories').insert({
      family_id: familyId,
      created_by: memberId,
      title: title.trim(),
      description: description.trim() || null,
      photo_path: photoPath,
      memory_date: memoryDate,
    });
    if (insertError) {
      if (photoPath) await db.storage.from('family-memories').remove([photoPath]);
      setError(insertError.message);
      setSaving(false);
      return;
    }
    setTitle('');
    setDescription('');
    setMemoryDate(localToday());
    setPhoto(null);
    if (fileRef.current) fileRef.current.value = '';
    setShowForm(false);
    setNotice('¡Recuerdo guardado! Ya forma parte del álbum familiar.');
    setSaving(false);
    await loadMemories();
  }

  async function toggleFavorite(memory: Memory) {
    setError('');
    const db = createClient();
    const { error: updateError } = await db.from('memories').update({ is_favorite: !memory.is_favorite }).eq('id', memory.id);
    if (updateError) { setError(updateError.message); return; }
    setMemories(current => current.map(item => item.id === memory.id ? { ...item, is_favorite: !item.is_favorite } : item));
  }

  if (loading) return <main className="grid min-h-screen place-items-center bg-[#fff9f0] p-6"><div className="flex items-center gap-3 rounded-2xl bg-white px-6 py-5 shadow-soft"><LoaderCircle className="animate-spin text-emerald-700"/><span className="font-semibold">Abriendo nuestro álbum…</span></div></main>;

  return (
    <main className="min-h-screen bg-[#fff9f0] px-4 py-6 text-[#263238] sm:px-8 sm:py-9">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/familia/panel" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-emerald-800 shadow-sm"><ArrowLeft size={16}/> Volver a mi familia</Link>
          <span className="inline-flex items-center gap-2 text-sm font-black"><Heart size={16} className="text-[#ff8066]" fill="currentColor"/> JUNTOS</span>
        </header>

        <section className="mt-7 rounded-[2rem] bg-[#DDF4E7] p-6 shadow-soft sm:p-9">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 text-xs font-bold text-emerald-800"><Camera size={14}/> Nuestra historia en imágenes</span>
          <h1 className="mt-4 text-3xl font-black sm:text-4xl">Álbum de recuerdos</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-700 sm:text-base">Los pequeños momentos se convierten en grandes recuerdos. Guarden aquí las experiencias que quieren conservar para siempre.</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <div className="rounded-2xl bg-white/80 px-4 py-3"><p className="text-2xl font-black">{memories.length}</p><p className="text-xs font-semibold text-slate-500">Recuerdos guardados</p></div>
            <div className="rounded-2xl bg-white/80 px-4 py-3"><p className="text-2xl font-black">{memories.filter(m => m.is_favorite).length}</p><p className="text-xs font-semibold text-slate-500">Favoritos</p></div>
          </div>
        </section>

        <section className="mt-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div><p className="text-xs font-black uppercase tracking-[.16em] text-[#ff8066]">Nuestra colección</p><h2 className="mt-1 text-2xl font-black">Momentos para recordar</h2></div>
            <button onClick={() => { setShowForm(v => !v); setError(''); setNotice(''); }} className="inline-flex items-center gap-2 rounded-full bg-[#263238] px-5 py-3 text-sm font-bold text-white shadow-soft hover:bg-emerald-800">{showForm ? <X size={17}/> : <ImagePlus size={17}/>} {showForm ? 'Cerrar' : 'Agregar recuerdo'}</button>
          </div>

          {error && <p role="alert" className="mb-4 rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
          {notice && <p role="status" className="mb-4 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}

          {showForm && <form onSubmit={saveMemory} className="mb-7 rounded-3xl bg-white p-5 shadow-soft sm:p-7">
            <h3 className="text-xl font-black">Guardar un nuevo recuerdo</h3>
            <p className="mt-1 text-sm text-slate-500">Agrega una foto y cuéntanos por qué este momento es especial.</p>
            <label className="mt-5 block text-sm font-bold">Título del recuerdo<input required maxLength={100} value={title} onChange={e => setTitle(e.target.value)} placeholder="Ej. Una tarde llena de risas" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-emerald-600"/></label>
            <label className="mt-4 block text-sm font-bold">¿Qué pasó ese día?<textarea maxLength={1000} rows={3} value={description} onChange={e => setDescription(e.target.value)} placeholder="Escribe un detalle que quieran recordar…" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-emerald-600"/></label>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-bold">Fecha del recuerdo<input type="date" required value={memoryDate} onChange={e => setMemoryDate(e.target.value)} max={localToday()} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"/></label>
              <div><p className="text-sm font-bold">Fotografía (opcional)</p><input ref={fileRef} type="file" accept="image/*" onChange={e => choosePhoto(e.target.files?.[0])} className="mt-2 block w-full text-sm text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-emerald-50 file:px-4 file:py-2 file:font-bold file:text-emerald-800"/></div>
            </div>
            {photoPreview && <div className="relative mt-4 w-fit"><img src={photoPreview} alt="Vista previa del recuerdo" className="max-h-56 max-w-full rounded-2xl object-cover"/><button type="button" onClick={() => { setPhoto(null); if (fileRef.current) fileRef.current.value = ''; }} aria-label="Quitar fotografía" className="absolute right-2 top-2 rounded-full bg-white p-2 shadow"><X size={16}/></button></div>}
            <p className="mt-2 text-xs text-slate-400">Imágenes de hasta 8 MB. Las fotografías se guardan en un espacio privado de la familia.</p>
            <button disabled={saving} type="submit" className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-800 px-5 py-3 font-bold text-white disabled:opacity-60">{saving ? <><LoaderCircle size={17} className="animate-spin"/> Guardando…</> : <><Upload size={17}/> Guardar en nuestro álbum</>}</button>
          </form>}

          {memories.length === 0 ? <div className="rounded-3xl bg-white px-6 py-12 text-center shadow-soft"><span className="text-5xl">📸</span><h3 className="mt-4 text-xl font-black">Aquí comienza su historia</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">Todavía no hay recuerdos guardados. Agreguen la primera foto de un momento especial que hayan vivido juntos.</p><button onClick={() => setShowForm(true)} className="mt-5 rounded-full bg-emerald-800 px-5 py-3 text-sm font-bold text-white">Guardar nuestro primer recuerdo</button></div> :
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{memories.map(memory => <article key={memory.id} className="overflow-hidden rounded-3xl bg-white shadow-soft">
              {memory.photo_url ? <img src={memory.photo_url} alt={memory.title} loading="lazy" className="h-56 w-full object-cover"/> : <div className="grid h-44 place-items-center bg-[#FFF0C2] text-6xl">💛</div>}
              <div className="p-5"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold text-slate-400">{readableDate(memory.memory_date)}</p><h3 className="mt-1 break-words text-lg font-black">{memory.title}</h3></div><button onClick={() => void toggleFavorite(memory)} aria-label={memory.is_favorite ? 'Quitar de favoritos' : 'Marcar como favorito'} className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${memory.is_favorite ? 'bg-rose-50 text-rose-600' : 'bg-slate-50 text-slate-400 hover:text-rose-500'}`}><Heart size={18} fill={memory.is_favorite ? 'currentColor' : 'none'}/></button></div>
                {memory.description && <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">{memory.description}</p>}
              </div>
            </article>)}</div>
          }
        </section>

        <section className="mt-8 rounded-3xl bg-[#FFF0C2] p-6"><h2 className="font-black">Los recuerdos son nuestro tesoro</h2><p className="mt-1 text-sm leading-6 text-amber-950/80">Cada fotografía cuenta una historia. Guarden momentos sencillos: una comida juntos, un juego, una celebración o una tarde de risas.</p></section>
        <footer className="py-8 text-center text-xs font-semibold text-slate-400">JUNTOS ♥ · EL SECRETO DEL BUEN VIVIR</footer>
      </div>
    </main>
  );
}

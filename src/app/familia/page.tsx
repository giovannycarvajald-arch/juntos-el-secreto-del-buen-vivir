'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

export default function FamilyPage() {
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
  const [name, setName] = useState('');
  const [familyName, setFamilyName] = useState('Nuestra familia');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function ensureFamily(supabase: ReturnType<typeof createClient>, user: { id: string; user_metadata?: { display_name?: string; family_name?: string } }) {
    const { data: memberships, error: membershipError } = await supabase
      .from('family_members')
      .select('id')
      .limit(1);
    if (membershipError) throw membershipError;
    if (memberships && memberships.length > 0) return false;

    const { data: family, error: familyError } = await supabase
      .from('families')
      .insert({
        name: (user.user_metadata?.family_name || 'Nuestra familia').trim(),
        created_by: user.id,
      })
      .select('id')
      .single();
    if (familyError) throw familyError;

    const displayName = (user.user_metadata?.display_name || 'Administrador').trim();
    const { error: memberError } = await supabase
      .from('family_members')
      .update({ display_name: displayName })
      .eq('auth_user_id', user.id)
      .eq('family_id', family.id);
    if (memberError) throw memberError;
    return true;
  }

  async function resendConfirmation() {
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: `${window.location.origin}/familia` },
      });
      if (resendError) throw resendError;
      setMessage('Te enviamos un nuevo correo de confirmación. Usa el enlace más reciente.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos reenviar el correo. Inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const supabase = createClient();
      if (mode === 'signup') {
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: name.trim(), family_name: familyName.trim() }, emailRedirectTo: `${window.location.origin}/familia` },
        });
        if (authError) throw authError;
        if (!data.session || !data.user) {
          setMessage('Tu cuenta fue creada. Revisa tu correo para confirmar el registro. Si el enlace venció, puedes solicitar uno nuevo aquí.');
          return;
        }
        await ensureFamily(supabase, data.user);
        setMessage('¡Cuenta y espacio familiar creados! Ya puedes entrar a tu familia.');
        setMode('login');
      } else {
        const { data, error: loginError } = await supabase.auth.signInWithPassword({ email, password });
        if (loginError) throw loginError;
        if (!data.user) throw new Error('No pudimos recuperar tu usuario. Intenta iniciar sesión nuevamente.');
        const created = await ensureFamily(supabase, data.user);
        setMessage(created
          ? '¡Bienvenido! Tu espacio familiar fue creado correctamente.'
          : '¡Sesión iniciada! Ya encontramos tu espacio familiar. En el siguiente paso construiremos el panel familiar.');
      }
    } catch (err) {
      const detail = err && typeof err === 'object'
        ? ('message' in err && typeof err.message === 'string' ? err.message : JSON.stringify(err))
        : err instanceof Error ? err.message : String(err);
      setError(detail || 'No pudimos completar la operación. Inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#fff9f0] px-4 py-10 text-[#263238]">
      <div className="mx-auto max-w-xl">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-emerald-800 hover:underline">← Volver a JUNTOS</Link>
        <section className="mt-6 rounded-[2rem] bg-white p-6 shadow-soft sm:p-9">
          <div className="mb-6 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#ff826f] text-2xl text-white">♥</div>
            <h1 className="mt-4 text-3xl font-black">Espacio familiar</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">Un lugar privado para organizar retos, recuerdos y momentos en familia.</p>
          </div>
          <div className="mb-6 grid grid-cols-2 rounded-full bg-emerald-50 p-1">
            <button type="button" onClick={() => {setMode('signup');setError('');setMessage('');}} className={`rounded-full px-3 py-2 text-sm font-bold ${mode === 'signup' ? 'bg-white text-emerald-800 shadow' : 'text-slate-500'}`}>Crear cuenta</button>
            <button type="button" onClick={() => {setMode('login');setError('');setMessage('');}} className={`rounded-full px-3 py-2 text-sm font-bold ${mode === 'login' ? 'bg-white text-emerald-800 shadow' : 'text-slate-500'}`}>Iniciar sesión</button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && <>
              <label className="block text-sm font-semibold">Tu nombre<input required value={name} onChange={e=>setName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-emerald-600" placeholder="Nombre del adulto responsable"/></label>
              <label className="block text-sm font-semibold">Nombre de la familia<input required maxLength={80} value={familyName} onChange={e=>setFamilyName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-emerald-600" placeholder="Ej. Familia Carvajal"/></label>
            </>}
            <label className="block text-sm font-semibold">Correo electrónico<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-emerald-600" placeholder="tu@correo.com"/></label>
            <label className="block text-sm font-semibold">Contraseña<input required type="password" minLength={8} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={e=>setPassword(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-emerald-600" placeholder="Mínimo 8 caracteres"/></label>
            {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            {message && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
            {mode === 'signup' && email.trim() && <button type="button" disabled={loading} onClick={resendConfirmation} className="w-full rounded-full border border-emerald-700 px-5 py-3 text-sm font-bold text-emerald-800 disabled:opacity-50">{loading ? 'Enviando…' : 'Reenviar correo de confirmación'}</button>}
            <button disabled={loading} type="submit" className="w-full rounded-full bg-[#263238] px-5 py-3 font-bold text-white transition hover:bg-emerald-800 disabled:opacity-60">{loading ? 'Un momento…' : mode === 'signup' ? 'Crear mi espacio familiar' : 'Entrar a mi familia'}</button>
          </form>
          <p className="mt-5 text-center text-xs leading-5 text-slate-500">Al crear una cuenta, el adulto responsable será el administrador inicial del espacio familiar.</p>
        </section>
      </div>
    </main>
  );
}

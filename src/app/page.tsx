import { CalendarDays, Camera, CircleHelp, Clock3, Heart, Sparkles, Star, Trophy, Users, WandSparkles } from 'lucide-react';
const modules = [
 {title:'Retos diarios',detail:'Una misión para compartir',icon:Sparkles,color:'bg-[#FFE7D9]'},
 {title:'Ruleta familiar',detail:'Que la sorpresa elija',icon:WandSparkles,color:'bg-[#FFF0C2]'},
 {title:'Preguntas',detail:'Conversemos y conozcámonos',icon:CircleHelp,color:'bg-[#E9E2FF]'},
 {title:'Recompensas',detail:'Celebramos cada logro',icon:Trophy,color:'bg-[#DDF4E7]'},
 {title:'Recuerdos',detail:'Nuestra historia en imágenes',icon:Camera,color:'bg-[#DDF1FA]'},
 {title:'Sin pantallas',detail:'Tiempo presente, juntos',icon:Clock3,color:'bg-[#FFE2EB]'},
 {title:'Calendario',detail:'Planes que nos unen',icon:CalendarDays,color:'bg-[#E6EAFE]'},
];
export default function HomePage() {
 return <main className="min-h-screen px-4 py-6 sm:px-8"><div className="mx-auto max-w-6xl">
  <header className="flex items-center justify-between">
   <a href="/" className="flex items-center gap-2"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-juntos-coral text-white shadow-soft"><Heart fill="currentColor" size={22}/></span><span><span className="block text-xl font-black">JUNTOS</span><span className="block text-[9px] font-bold tracking-[.18em] text-slate-500">EL SECRETO DEL BUEN VIVIR</span></span></a>
   <a href="/familia" className="inline-flex cursor-pointer items-center rounded-full bg-white px-4 py-2 text-xs font-bold text-emerald-700 shadow-soft transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2">Espacio familiar</a>
  </header>
  <section className="relative mt-8 overflow-hidden rounded-[2rem] bg-[#DDF4E7] p-6 shadow-soft sm:p-10"><div className="relative z-10 max-w-2xl">
   <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 text-xs font-bold text-emerald-800"><Star size={14} fill="currentColor"/> Hoy es un buen día</span>
   <h1 className="mt-5 text-4xl font-black leading-tight tracking-tight sm:text-6xl">Menos pantallas.<br/><span className="text-emerald-700">Más momentos.</span></h1>
   <p className="mt-4 max-w-lg text-base leading-7 text-slate-700 sm:text-lg">Pequeños retos, grandes conversaciones y recuerdos que se quedan para siempre.</p>
   <a href="#actividades" className="mt-7 inline-flex items-center gap-2 rounded-full bg-juntos-ink px-6 py-3 font-bold text-white hover:-translate-y-0.5 hover:shadow-soft">Descubrir actividades <Sparkles size={17}/></a>
  </div><div aria-hidden="true" className="pointer-events-none absolute -bottom-16 -right-8 hidden h-72 w-72 rounded-full border-[28px] border-white/40 sm:block"/><div aria-hidden="true" className="pointer-events-none absolute right-16 top-10 hidden rotate-12 text-7xl sm:block">☀️</div><div aria-hidden="true" className="pointer-events-none absolute bottom-8 right-28 hidden text-6xl sm:block">🌱</div></section>
  <section className="mt-8 grid gap-4 sm:grid-cols-[1.2fr_.8fr]">
   <article className="rounded-3xl bg-white p-6 shadow-soft"><div className="flex items-center justify-between"><span className="text-sm font-bold text-slate-500">RETO DE BIENVENIDA</span><span className="rounded-full bg-[#FFF0C2] px-3 py-1 text-xs font-bold text-amber-800">15 minutos</span></div><h2 className="mt-3 text-2xl font-black">El detective familiar 🔎</h2><p className="mt-2 leading-7 text-slate-600">Cada persona cuenta tres cosas sobre sí misma: dos verdaderas y una inventada. ¡Los demás deben descubrir la mentira!</p><div className="mt-5 flex flex-wrap items-center gap-3"><span className="rounded-full bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-800">+20 puntos al completar</span><span className="text-sm text-slate-500">De 2 a 6 participantes</span></div><button disabled className="mt-6 rounded-full bg-juntos-ink px-5 py-3 text-sm font-bold text-white opacity-60">Próximamente: iniciar reto</button></article>
   <article className="flex flex-col justify-between rounded-3xl bg-[#FFF0C2] p-6 shadow-soft"><div><span className="text-sm font-bold text-amber-900/70">NUESTRA META</span><h2 className="mt-3 text-2xl font-black">Un ratito para nosotros</h2><p className="mt-2 text-sm leading-6 text-amber-950/80">Apartemos un momento del día para mirarnos, escucharnos y jugar.</p></div><div className="mt-8 flex items-center justify-between"><div><p className="text-3xl font-black">20<span className="text-lg"> min</span></p><p className="text-xs font-semibold text-amber-900/70">Meta sugerida diaria</p></div><span className="text-5xl">🧡</span></div></article>
  </section>
  <section id="actividades" className="mt-10"><div className="mb-5 flex items-end justify-between"><div><p className="text-sm font-bold uppercase tracking-wider text-juntos-coral">Explorar</p><h2 className="mt-1 text-2xl font-black sm:text-3xl">Nuestro mundo juntos</h2></div><span className="hidden items-center gap-1 text-sm font-semibold text-slate-500 sm:flex"><Users size={16}/> Toda la familia</span></div>
   <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{modules.map(({title,detail,icon:Icon,color})=><article key={title} className="rounded-3xl bg-white p-5 shadow-soft transition hover:-translate-y-1"><span className={`grid h-12 w-12 place-items-center rounded-2xl ${color}`}><Icon size={23}/></span><h3 className="mt-4 font-extrabold">{title}</h3><p className="mt-1 text-sm leading-6 text-slate-500">{detail}</p></article>)}</div>
  </section>
  <footer className="mt-12 border-t border-orange-100 py-7 text-center"><p className="font-black">JUNTOS <span className="text-juntos-coral">♥</span></p><p className="mt-1 text-xs text-slate-500">EL SECRETO DEL BUEN VIVIR · Hecho para crear momentos.</p></footer>
 </div></main>;
}

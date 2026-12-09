# JUNTOS — EL SECRETO DEL BUEN VIVIR

Starter inicial de la aplicación familiar JUNTOS.

## Stack
- Next.js App Router
- TypeScript
- Tailwind CSS
- Supabase (Auth, Postgres y Storage)

## Requisitos
- Node.js 20.9+
- npm
- Proyecto de Supabase

## Instalación
```bash
npm install
cp .env.example .env.local
# Completa NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY
npm run dev
```
Abre http://localhost:3000.

## Base de datos
Aplica `supabase/migrations/202612090001_initial_schema.sql` en el SQL Editor de Supabase o mediante Supabase CLI.

## Seguridad
- RLS habilitado en todas las tablas familiares.
- Acceso limitado a miembros autenticados.
- Solo padres administran miembros, retos, recompensas y calendario.
- Los PIN no se guardan en texto plano. La autenticación infantil por PIN requiere una Edge Function con hash seguro y limitación de intentos; no está activada en este starter.

## Siguiente etapa
1. Crear proyecto Supabase.
2. Aplicar la migración.
3. Configurar variables de entorno.
4. Implementar onboarding y autenticación.

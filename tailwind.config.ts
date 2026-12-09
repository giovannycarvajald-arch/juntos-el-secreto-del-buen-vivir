import type { Config } from 'tailwindcss';
const config: Config = {
 content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
 theme: { extend: {
  colors: { juntos: { ink:'#263238', coral:'#FF8066', sunshine:'#FFD166', mint:'#8BD3B0', sky:'#8ECAE6', lilac:'#B8A1E3', cream:'#FFF9F0' } },
  boxShadow: { soft:'0 12px 35px rgba(38, 50, 56, 0.08)' }
 }},
 plugins:[]
};
export default config;

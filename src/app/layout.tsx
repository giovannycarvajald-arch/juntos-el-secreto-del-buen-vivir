import type { Metadata, Viewport } from 'next';
import './globals.css';
export const metadata: Metadata = {
 title: 'JUNTOS — EL SECRETO DEL BUEN VIVIR',
 description: 'Menos pantallas. Más momentos en familia.',
 applicationName: 'JUNTOS', manifest: '/manifest.webmanifest',
};
export const viewport: Viewport = { themeColor:'#FFF9F0', width:'device-width', initialScale:1 };
export default function RootLayout({children}:{children:React.ReactNode}) {
 return <html lang="es"><body>{children}</body></html>;
}

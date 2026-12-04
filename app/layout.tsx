import type { Metadata, Viewport } from 'next';
import { Outfit, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'Forma Expo 2026 — 3D Conference Exhibition',
  description:
    'Mobile-first low-poly 3D conference exhibition with interactive booths and live virtual attendee navigation.',
  openGraph: {
    title: 'Forma Expo 2026 — 3D Conference Exhibition',
    description:
      'Mobile-first low-poly 3D conference exhibition with interactive booths and live virtual attendee navigation.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Forma Expo 2026 — 3D Conference Exhibition',
    description:
      'Mobile-first low-poly 3D conference exhibition with interactive booths and live virtual attendee navigation.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${jakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body
        className="bg-[#EEF1F5] text-slate-900 font-sans antialiased overflow-hidden select-none"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from 'next';
import { Caveat, Lora } from 'next/font/google';
import '@fontsource/galmuri11/latin-400.css';
import '@fontsource/galmuri11/latin-700.css';
import '@fontsource/galmuri11/extra-400.css';
import '@fontsource/galmuri11/extra-700.css';
import './globals.css';

const caveat = Caveat({
  variable: '--font-hand',
  subsets: ['latin'],
  weight: ['400', '600', '700'],
});

const lora = Lora({
  variable: '--font-serif',
  subsets: ['latin'],
  weight: ['400', '500', '600'],
});

export const viewport: Viewport = { viewportFit: 'cover' };

export const metadata: Metadata = {
  title: 'Little Memories — A Cozy Pixel-Art Photo Sanctuary',
  description:
    'An interactive pixel-art memory room and nostalgic digital scrapbook.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      className={`${caveat.variable} ${lora.variable} h-full`}
    >
      <body className="min-h-full flex flex-col bg-[#261A16] text-[#261A16] selection:bg-[#F2C97D]/40">
        {children}
      </body>
    </html>
  );
}

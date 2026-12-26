import type { Metadata } from 'next';
import { Caveat, Lora, Pixelify_Sans } from 'next/font/google';
import './globals.css';

const pixelify = Pixelify_Sans({
  variable: '--font-pixel',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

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

export const metadata: Metadata = {
  title: 'Little Memories — A Cozy Pixel-Art Photo Sanctuary',
  description:
    'An interactive pixel-art memory room and nostalgic digital scrapbook.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      className={`${pixelify.variable} ${caveat.variable} ${lora.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#261A16] text-[#261A16] selection:bg-[#F2C97D]/40">
        {children}
      </body>
    </html>
  );
}

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Book a Session',
  description: 'Book your session online.',
  openGraph: {
    title: 'Book a Session',
    description: 'Book your session online.',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'Book a Session',
    description: 'Book your session online.',
  },
};

export default function BookLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100dvh] bg-[#f8f9fb] text-slate-900">
      {children}
    </div>
  );
}

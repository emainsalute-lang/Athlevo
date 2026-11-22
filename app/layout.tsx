import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'Academy Hub | Multi-sport management', description: 'Athlete development, teams, training, and video records for multi-sport academies.' };
export default function RootLayout({ children }: {
    children: React.ReactNode;
}) { return <html lang="en"><body>{children}</body></html>; }

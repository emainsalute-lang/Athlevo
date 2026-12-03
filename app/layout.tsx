import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import './portal-redesign.css';
import './workspace-design.css';
import './typography.css';
import './enrollment.css';
import './daily-experience.css';
import './onboarding.css';
import './communication.css';
import './record-forms.css';
import './access-setup.css';
const inter = localFont({ src: '../public/fonts/InterVariable.woff2', variable: '--font-inter', weight: '100 900', display: 'swap' });
export const metadata: Metadata = { title: 'Athlevo | Academy portal', description: 'Manage academy registrations, teams, training and attendance.' };
export default function RootLayout({ children }: {
    children: React.ReactNode;
}) { return <html lang="en" className={inter.variable}><body>{children}</body></html>; }

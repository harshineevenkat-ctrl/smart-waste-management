import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'AI-Based Agentic Smart Waste Management System | IoT & AI Segregation',
  description:
    'Identify. Verify. Learn. Segregate. IoT-enabled Agentic Smart Waste Management System: MobileNetV2 AI vision, Human-in-the-Loop active learning, ultrasonic fill-level monitoring, Arduino servo lids, and municipal corporation dispatch.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-[#F7F8F6] text-[#1F2933] font-sans antialiased">
        {children}
      </body>
    </html>
  );
}

import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { DemoBanner } from '@/components/layout/DemoBanner';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Portuno ERP', template: '%s | Portuno ERP' },
  description:
    'ERP para lojas: vendas (PDV), estoque, compras, clientes, financeiro e emissão fiscal.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={inter.variable}>
      <body>
        <DemoBanner />
        {children}
      </body>
    </html>
  );
}

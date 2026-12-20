import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Invoice - Mudasir Traders',
  description: 'Digital sales invoice from Mudasir Traders, Dera Ghazi Khan.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function PublicInvoiceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

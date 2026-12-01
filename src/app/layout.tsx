import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'UP Police – Section 133 / 145 & BNSS 152 / 164 Report Portal',
  description:
    'Uttar Pradesh Police Portal for Public Nuisance (CrPC 133 / BNSS 152) and Land/Water Dispute (CrPC 145 / BNSS 164) Inquiry Reporting',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="hi">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}

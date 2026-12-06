import './globals.css';
import PwaRegister from './PwaRegister.js';

export const metadata = {
  title: { default: 'Chotu Khata - voice udhaar ledger for your shop', template: '%s | Chotu Khata' },
  description: 'Say "Ramu ke 100 rupaye udhaar" in your own language and Chotu writes it in your khata. A voice-first udhaar and payment ledger for kirana shopkeepers, in 13 Indian languages.',
  applicationName: 'Chotu Khata',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [{ url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180' }],
  },
  appleWebApp: { capable: true, title: 'Chotu Khata', statusBarStyle: 'black-translucent' },
  formatDetection: { telephone: false },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#22cf9d',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}

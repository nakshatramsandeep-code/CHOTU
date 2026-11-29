import './globals.css';

export const metadata = {
  title: 'Chotu Khata',
  description: 'Udhaar aur payment bolkar ya likhkar darj karein',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#1b5e20',
};

export default function RootLayout({ children }) {
  return (
    <html lang="hi">
      <body>{children}</body>
    </html>
  );
}

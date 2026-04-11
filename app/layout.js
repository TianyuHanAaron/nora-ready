import './globals.css';

export const metadata = {
  title: 'NORA',
  description: 'Nurse Operations and Response Assistance'
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

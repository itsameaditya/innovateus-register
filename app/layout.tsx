import type { Metadata } from 'next';
import { Libre_Franklin } from 'next/font/google';
import './globals.css';

// Libre Franklin is the typeface the live InnovateUS site uses.
const libreFranklin = Libre_Franklin({
  variable: '--font-libre-franklin',
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Register | InnovateUS',
  description:
    'Register for free InnovateUS workshops on AI and innovation skills for public professionals, and opt in to the weekly newsletter.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={libreFranklin.variable}>
      <body>
        <header className="masthead">
          <div className="masthead-inner">
            <a className="wordmark" href="https://innovate-us.org">
              Innovate<span>US</span>
            </a>
          </div>
        </header>
        <main className="page">{children}</main>
        <footer className="site-footer">
          Prototype built for the InnovateUS take-home exercise. Submissions are
          written to the <code>cw_intake</code> collection.
        </footer>
      </body>
    </html>
  );
}

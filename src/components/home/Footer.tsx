import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { Doodle } from './doodles';
import { NAV, REPO } from './nav';

export function Footer() {
  return (
    <footer className="relative overflow-hidden bg-h-ink text-h-on-ink">
      <div className="mx-auto max-w-[1440px] grid grid-cols-2 lg:grid-cols-[1.1fr_1.3fr_1fr_1fr_1fr] px-5 sm:px-8 lg:px-10 pt-10 pb-10">
        <div className="col-span-2 lg:col-span-1 flex flex-col pb-8 lg:pb-0 lg:pr-8">
          <p className="font-editorial text-[19px] leading-[1.25] max-w-[16ch]">Happy reading. Your books are in good hands: yours.</p>
          <Doodle name="doggie" light className="mt-6 w-36 h-auto" />
        </div>
        <div className="col-span-2 lg:col-span-1 pb-8 lg:pb-0 lg:px-8 lg:border-l border-white/10">
          <p className="text-[12.5px] leading-[1.6] text-h-on-ink-muted max-w-[34ch]">
            Lexiq is free and open source. Install it once and it’s always one tap away, even offline.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link to="/library" className="btn-press inline-flex items-center h-9 px-4 rounded-full bg-white text-[#1b1a17] text-[12.5px] font-medium">
              Open library
            </Link>
            <a href={REPO} target="_blank" rel="noreferrer" className="btn-press inline-flex items-center gap-1.5 h-9 px-4 rounded-full ring-1 ring-white/20 text-[12.5px]">
              GitHub
              <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden />
            </a>
          </div>
        </div>
        <FooterCol title="On this page">
          {NAV.map(n => <a key={n.href} href={n.href} className="footer-link">{n.label}</a>)}
        </FooterCol>
        <FooterCol title="Help">
          <a href="#faq" className="footer-link">Questions</a>
          <a href={`${REPO}/issues`} target="_blank" rel="noreferrer" className="footer-link">Report a problem</a>
          <a href={`${REPO}/issues`} target="_blank" rel="noreferrer" className="footer-link">Suggest an idea</a>
        </FooterCol>
        <FooterCol title="Privacy" className="col-span-2 lg:col-span-1">
          <span className="text-[12.5px] leading-[1.7] text-h-on-ink-muted">No accounts.<br />No tracking.<br />No uploads.</span>
          <span className="mt-auto pt-6 text-[11px] leading-[1.5] text-h-on-ink-muted/70">
            © {new Date().getFullYear()} lexiq · Illustrations by{' '}
            <a href="https://www.opendoodles.com" target="_blank" rel="noreferrer" className="underline underline-offset-2">Open Doodles</a>
          </span>
        </FooterCol>
      </div>
      <p aria-hidden className="footer-mark font-editorial select-none text-center leading-[1] pt-[0.05em] text-[clamp(8rem,32vw,30rem)] -mb-[0.32em] tracking-[-0.04em]">
        lexiq
      </p>
    </footer>
  );
}

function FooterCol({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col items-start gap-2.5 pt-8 lg:pt-0 lg:px-8 border-t lg:border-t-0 lg:border-l border-white/10 ${className}`}>
      <p className="text-[12.5px] font-medium mb-1">{title}</p>
      {children}
    </div>
  );
}

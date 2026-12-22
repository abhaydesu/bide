import { FileArchive, FileJson, FileText, Folder } from 'lucide-react';

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

interface Row {
  depth: number;
  icon: typeof FileText;
  name: string;
  hint?: string;
  size: string;
  strong?: boolean;
}

/** What a full backup actually contains, mirroring createFullBackup() in lib/backup. */
export function BackupTree() {
  const rows: Row[] = [
    { depth: 0, icon: FileArchive, name: `lexiq-backup-${today()}.zip`, size: '38.4 MB', strong: true },
    { depth: 1, icon: FileJson, name: 'lexiq-backup.json', hint: 'notes, progress, lists', size: '184 KB' },
    { depth: 1, icon: Folder, name: 'books/', size: '' },
    { depth: 2, icon: FileText, name: '3f9c2e1a.epub', hint: 'Walden', size: '412 KB' },
    { depth: 2, icon: FileText, name: '7b20d4e9.pdf', hint: 'Field Notes', size: '31.6 MB' },
    { depth: 2, icon: FileText, name: 'c51a08f7.epub', hint: 'Middlemarch', size: '1.9 MB' },
  ];

  return (
    <div className="w-full rounded-[12px] bg-h-card shadow-[0_1px_2px_rgba(30,24,16,0.05),0_12px_28px_-14px_rgba(30,24,16,0.25)]">
      <ul className="py-2 font-mono text-[11.5px] sm:text-[12px]">
        {rows.map(r => {
          const Icon = r.icon;
          return (
            <li key={r.name} className="flex items-center gap-2.5 py-1.5 pr-4" style={{ paddingLeft: 14 + r.depth * 18 }}>
              <Icon size={14} strokeWidth={1.5} className="shrink-0 text-h-muted" aria-hidden />
              <span className="min-w-0 flex-1 truncate">
                <span className={r.strong ? 'font-medium' : ''}>{r.name}</span>
                {r.hint && <span className="hidden sm:inline text-h-muted font-sans text-[12px]">&ensp;{r.hint}</span>}
              </span>
              <span className="shrink-0 text-h-muted tabular-nums">{r.size}</span>
            </li>
          );
        })}
      </ul>
      <div className="flex items-center justify-between gap-4 px-4 py-2.5 border-t border-h-line text-[12px] text-h-muted">
        <span>Or notes only</span>
        <span className="font-mono text-[11.5px] tabular-nums truncate">lexiq-notes-{today()}.json</span>
      </div>
    </div>
  );
}

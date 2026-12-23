import type { ButtonHTMLAttributes } from 'react';
import type { Icon } from './icons';

interface Props extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** What it does. Read out by screen readers, and shown by <Tips /> when it's pointed at. */
  label: string;
  icon: Icon;
  /** The key that does the same, if there is one. */
  shortcut?: string;
  size?: number;
}

/** A button that's only an icon. */
export function IconButton({ label, icon: Icon, shortcut, size = 19, ...rest }: Props) {
  return (
    <button type="button" aria-label={label} aria-keyshortcuts={shortcut} data-tip={label} data-key={shortcut} {...rest}>
      <Icon size={size} />
    </button>
  );
}

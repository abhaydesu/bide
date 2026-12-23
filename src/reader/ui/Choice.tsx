import { useId, type ReactNode } from 'react';

interface Props<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: ReactNode; name?: string }[];
  onChange: (value: T) => void;
  className?: string;
  /** The options are pictures, so say their names when they're pointed at. */
  tips?: boolean;
}

/** A row of options where one is always chosen. Radio buttons underneath, so arrow keys and screen readers just work. */
export function Choice<T extends string>({ label, value, options, onChange, className = '', tips }: Props<T>) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className={`rdr-choice ${className}`}>
      <p aria-hidden>{label}</p>
      <div>
        {options.map(o => (
          <label key={o.value} data-tip={tips ? o.name : undefined}>
            <input type="radio" name={name} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} aria-label={o.name} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

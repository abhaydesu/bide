import type { ReactNode } from 'react';
import { AlignBoth, AlignStart, BookOpen, Expand, Minus, Page, Play, Plus, Scroll, type Icon } from '../../components/common/icons';
import { IconButton } from '../../components/common/IconButton';
import { FONTS, SIZES, ZOOM, type Layout, type ReaderSettings } from '../logic/settings';
import { customTheme, THEMES, type CustomColors, type ThemeChoice } from '../logic/themes';
import { Choice } from './Choice';
import { CloseLines, LongLines, MiddlingLines, NormalLines, OpenLines, ShortLines } from './glyphs';
import { Panel } from './Panel';

interface Props {
  /** Pages that are fixed, as in a comic, have no type to change and only one way to lay them out. */
  kind: 'text' | 'pdf' | 'fixed';
  settings: ReaderSettings;
  /** What "auto" currently looks like. */
  themeId: ThemeChoice;
  custom: CustomColors;
  onChange: (change: Partial<ReaderSettings>) => void;
  onCustom: (colors: CustomColors) => void;
  onAutoScroll: () => void;
  onFullScreen?: () => void;
  onClose: () => void;
}

export function TypePanel({ kind, settings, themeId, custom, onChange, onCustom, onAutoScroll, onFullScreen, onClose }: Props) {
  // A phone has no room for two pages, or for a longer line.
  const roomy = innerWidth >= 700;
  const icon = { size: 20 };
  const layouts: { value: Layout; name: string; label: ReactNode }[] = [
    ...(roomy ? [{ value: 'double' as const, name: 'Two pages', label: <BookOpen {...icon} /> }] : []),
    { value: 'single', name: roomy ? 'One page' : 'Pages', label: <Page {...icon} /> },
    { value: 'scroll', name: 'Scroll', label: <Scroll {...icon} /> },
  ];

  return (
    <Panel
      title={kind === 'text' ? 'Type and page' : 'Page'}
      onClose={onClose}
      actions={onFullScreen && <IconButton label="Full screen" shortcut="F" icon={Expand} size={18} className="l-icon-btn" onClick={onFullScreen} />}
      compact
    >
      <div className="rdr-type">
        <Choice
          label="Page color"
          className="rdr-pages"
          tips
          value={themeId}
          onChange={theme => onChange({ theme })}
          options={[...THEMES, customTheme(custom)].map(t => ({
            value: t.id as ThemeChoice,
            name: t.name,
            label: <i style={{ backgroundColor: t.page, color: t.text }}>Aa</i>,
          }))}
        />
        {settings.theme === 'custom' && (
          <div className="rdr-custom">
            <label>Page<input type="color" value={custom.bg} onChange={e => onCustom({ ...custom, bg: e.target.value })} /></label>
            <label>Text<input type="color" value={custom.text} onChange={e => onCustom({ ...custom, text: e.target.value })} /></label>
          </div>
        )}
        {kind === 'text' && (
          <>
            <Choice
              label="Typeface"
              className="rdr-faces"
              value={settings.font}
              onChange={font => onChange({ font })}
              options={FONTS.map(f => ({ value: f.id, name: f.name, label: <><b style={{ fontFamily: f.stack }}>{f.name}</b>{f.note}</> }))}
            />
            <Stepper label="Text size" value={settings.size} step={1} {...SIZES} show={String} onChange={size => onChange({ size })} />
            <Choice
              label="Line spacing"
              className="rdr-line"
              tips
              value={settings.spacing}
              onChange={spacing => onChange({ spacing })}
              options={[{ value: 'close', name: 'Close', label: <CloseLines /> }, { value: 'normal', name: 'Normal', label: <NormalLines /> }, { value: 'open', name: 'Open', label: <OpenLines /> }]}
            />
            {roomy && (
              <Choice
                label="Line length"
                className="rdr-line"
                tips
                value={settings.width}
                onChange={width => onChange({ width })}
                options={[{ value: 'narrow', name: 'Short', label: <ShortLines /> }, { value: 'normal', name: 'Normal', label: <MiddlingLines /> }, { value: 'wide', name: 'Long', label: <LongLines /> }]}
              />
            )}
            <Choice
              label="Edges"
              className="rdr-line"
              tips
              value={settings.justify ? 'both' : 'left'}
              onChange={edges => onChange({ justify: edges === 'both' })}
              options={[{ value: 'left', name: 'Straight on the left', label: <AlignStart {...icon} /> }, { value: 'both', name: 'Straight on both sides', label: <AlignBoth {...icon} /> }]}
            />
          </>
        )}
        {kind !== 'fixed' && <Choice label="Layout" className="rdr-line" tips value={!roomy && settings.layout === 'double' ? 'single' : settings.layout} onChange={layout => onChange({ layout })} options={layouts} />}
        {kind === 'pdf' && <Stepper label="Zoom" value={settings.zoom} step={0.1} {...ZOOM} show={z => `${Math.round(z * 100)}%`} onChange={zoom => onChange({ zoom: Math.round(zoom * 10) / 10 })} />}
        {kind !== 'fixed' && settings.layout === 'scroll' && <button type="button" className="l-btn-quiet" onClick={onAutoScroll}><Play size={17} />Scroll by itself</button>}
      </div>
    </Panel>
  );
}

interface StepperProps {
  label: string;
  /** Shown in place of the label. */
  icon?: Icon;
  value: number;
  min: number;
  max: number;
  step: number;
  show: (value: number) => string;
  onChange: (value: number) => void;
}

export function Stepper({ label, icon: Icon, value, min, max, step, show, onChange }: StepperProps) {
  return (
    <div className="rdr-stepper" role="group" aria-label={label}>
      {Icon ? <Icon size={19} data-tip={label} /> : <span aria-hidden>{label}</span>}
      <button type="button" aria-label={`${label}: less`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}><Minus size={17} /></button>
      <output>{show(value)}</output>
      <button type="button" aria-label={`${label}: more`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}><Plus size={17} /></button>
    </div>
  );
}

/** Lines of text, drawn the way a setting would make them look. */
function Lines({ at, inset = 3 }: { at: number[]; inset?: number }) {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
      {at.map(y => <path key={y} d={`M${inset} ${y}H${24 - inset}`} />)}
    </svg>
  );
}

const EVEN = [5, 9.7, 14.3, 19];

export const CloseLines = () => <Lines at={[6.75, 10.25, 13.75, 17.25]} />;
export const NormalLines = () => <Lines at={EVEN} />;
export const OpenLines = () => <Lines at={[4, 12, 20]} />;
export const ShortLines = () => <Lines at={EVEN} inset={7.5} />;
export const MiddlingLines = () => <Lines at={EVEN} inset={4.5} />;
export const LongLines = () => <Lines at={EVEN} inset={1.5} />;

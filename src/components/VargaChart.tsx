import { GRAHAS, RASHIS } from '~/content/vedic-mapping';
import type { VargaChart } from '~/lib/astro';
import { cx } from '~/lib/ui';

const VARGA_NAMES: Record<VargaChart['varga'], { title: string; sub: string }> = {
  d1: { title: 'D1 - Rāśi', sub: 'The birth sign, the whole zodiac divided into twelve signs.' },
  d9: { title: 'D9 - Navāṁśa', sub: 'Navāṁśa, the ninth division, nine parts of 3°20′ to a sign.' },
  d10: { title: 'D10 - Daśāṁśa', sub: 'Daśāṁśa, the tenth division, the sign ten from the rāśi.' },
  d12: { title: 'D12 - Dvādaśāṁśa', sub: 'Dvādaśāṁśa, the twelfth division, the sign twelve from the rāśi.' },
};

interface VargaChartProps {
  varga: VargaChart;
}

export default function VargaChartView({ varga }: VargaChartProps) {
  const name = VARGA_NAMES[varga.varga];

  return (
    <section className="panel p-5">
      <header className="mb-4">
        <p className="mono text-[10px] uppercase tracking-[0.22em] text-mute">Varga chart</p>
        <h2 className="display text-xl font-semibold text-bone mt-1">{name.title}</h2>
        <p className="text-sm text-mute mt-1">{name.sub}</p>
        <p className="text-sm text-bone mt-2">
          Lagna <span className="text-gold">{varga.lagnaSign}</span>
        </p>
      </header>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {RASHIS.map((sign) => {
          const inSign = varga.placements.filter((placement) => placement.signIndex === sign.index);
          const isLagna = sign.index === varga.lagnaSignIndex;

          return (
            <li
              key={sign.english}
              className={cx(
                'rounded-xl border p-3 min-h-24',
                isLagna ? 'border-gold/50 bg-gold/5' : 'border-gold/20 bg-void/40',
              )}
            >
              <div className="mono text-[10px] uppercase tracking-[0.22em] text-mute flex items-center justify-between gap-2">
                <span>{sign.english}</span>
                {isLagna ? <span className="text-gold">Lagna</span> : null}
              </div>
              <ul className="mt-2 space-y-1">
                {inSign.map((placement) => (
                  <li
                    key={placement.planet}
                    className="text-xs text-bone flex items-center justify-between gap-2"
                    aria-label={`${GRAHAS[placement.planet].name} in ${placement.sign} at ${placement.degreeInSign.toFixed(2)} degrees`}
                  >
                    <span style={{ color: GRAHAS[placement.planet].colour.accent }}>
                      {GRAHAS[placement.planet].name}
                    </span>
                    <span className="mono text-[10px] text-mute">{placement.degreeInSign.toFixed(2)}°</span>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

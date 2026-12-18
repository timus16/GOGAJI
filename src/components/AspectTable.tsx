import { ASPECT_NAMES, ASPECT_RULES, GRAHAS, PLANET_ORDER, type PlanetKey } from '~/content/vedic-mapping';
import type { Aspect } from '~/lib/astro';

interface AspectTableProps {
  aspects: Aspect[];
}

function orderOf(key: PlanetKey): number {
  const index = PLANET_ORDER.indexOf(key);
  return index === -1 ? PLANET_ORDER.length : index;
}

export default function AspectTable({ aspects }: AspectTableProps) {
  const rows = [...aspects].sort(
    (a, b) => orderOf(a.from) - orderOf(b.from) || orderOf(a.to) - orderOf(b.to),
  );

  return (
    <section className="panel p-5">
      <header className="mb-3">
        <p className="mono text-[10px] uppercase tracking-[0.22em] text-mute">Dṛṣṭi</p>
        <h2 className="display text-lg font-semibold text-bone mt-1">Planetary aspects</h2>
      </header>
      {rows.length === 0 ? (
        <p className="text-sm text-mute">No aspects in this chart</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-mute">
                <th className="py-1 pr-3 font-normal">Planet</th>
                <th className="py-1 pr-3 font-normal">Aspect</th>
                <th className="py-1 pr-3 font-normal">Planet</th>
                <th className="py-1 pr-3 font-normal">Angle</th>
                <th className="py-1 font-normal">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((aspect) => {
                const rule = ASPECT_RULES.find((candidate) => candidate.from === aspect.from && candidate.provisional);
                const provisionalNote = rule?.note ?? 'The nodal aspect rule is disputed; treat this as provisional.';

                return (
                  <tr
                    key={`${aspect.from}-${aspect.to}-${aspect.type}`}
                    className="border-t border-gold/10"
                    title={aspect.provisional ? provisionalNote : undefined}
                  >
                    <td className="py-1 pr-3 text-bone">{GRAHAS[aspect.from].name}</td>
                    <td className="py-1 pr-3 text-bone">{ASPECT_NAMES[aspect.type]}</td>
                    <td className="py-1 pr-3 text-bone">{GRAHAS[aspect.to].name}</td>
                    <td className="py-1 pr-3 text-mute">{aspect.degrees.toFixed(1)}°</td>
                    <td className="py-1 text-mute">
                      {aspect.provisional ? (
                        <span
                          className="mono text-[10px] uppercase tracking-[0.22em] text-gold"
                          title={provisionalNote}
                          aria-label={provisionalNote}
                        >
                          provisional
                        </span>
                      ) : (
                        <span className="mono text-[10px] uppercase tracking-[0.22em]">standard</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

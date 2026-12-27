import { cn } from '~/lib/utils';

import type { OpeningGroup } from '~/features/menu-designs/menu/business';
import { word } from '~/features/menu-designs/words';

const LETTERS =
    'text-[length:max(var(--kit-letter-min),calc(27*var(--kit-unit)))]';

interface OpeningHoursProps {
    readonly groups: readonly OpeningGroup[];
    readonly isStacked?: boolean;
}

export function OpeningHours({ groups, isStacked = false }: OpeningHoursProps) {
    if (groups.length === 0) {
        return null;
    }

    return (
        <div className="flex flex-col gap-[calc(20*var(--kit-unit))]">
            <p className="text-[length:max(var(--kit-letter-min),calc(25*var(--kit-unit)))] font-bold text-kit-heading">
                {word('opening_hours')}
            </p>
            <div className="flex flex-col">
                {groups.map(({ name, rows }) => (
                    <div
                        className={cn(
                            'grid border-kit-line py-[calc(12*var(--kit-unit))] not-first:border-t',
                            isStacked
                                ? 'gap-[calc(8*var(--kit-unit))]'
                                : 'grid-cols-[calc(240*var(--kit-unit))_1fr] gap-[calc(20*var(--kit-unit))]',
                        )}
                        key={name}
                    >
                        <span
                            className={cn(
                                LETTERS,
                                'leading-[1.3] font-bold text-kit-ink',
                            )}
                        >
                            {name}
                        </span>
                        <span className="flex flex-col gap-[calc(4*var(--kit-unit))]">
                            {rows.map(({ days, hours }) => (
                                <span
                                    className={cn(
                                        LETTERS,
                                        'grid grid-cols-[calc(160*var(--kit-unit))_1fr] gap-[calc(20*var(--kit-unit))] leading-[1.4] tabular-nums',
                                    )}
                                    key={days}
                                >
                                    <span className="text-kit-quiet">
                                        {days}
                                    </span>
                                    <span className="font-semibold whitespace-nowrap text-kit-ink">
                                        {hours}
                                    </span>
                                </span>
                            ))}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}

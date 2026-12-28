import { useTranslations } from 'next-intl';

import type { OpeningGroup } from '~/features/menu-designs/menu/business';
import { cn } from '~/lib/utils';

const LETTERS =
    'text-[length:max(var(--kit-letter-min),calc(27*var(--kit-unit)*var(--kit-letter-fit,1)))]';

interface OpeningHoursProps {
    readonly groups: readonly OpeningGroup[];
    readonly isStacked?: boolean;
}

export function OpeningHours({ groups, isStacked = false }: OpeningHoursProps) {
    const t = useTranslations('menuSheets.hours');
    if (groups.length === 0) {
        return null;
    }

    return (
        <div className="flex flex-col gap-[calc(20*var(--kit-unit))]">
            <p className="text-kit-heading text-[length:max(var(--kit-letter-min),calc(25*var(--kit-unit)*var(--kit-letter-fit,1)))] font-bold">
                {t('title')}
            </p>
            <div className="flex flex-col">
                {groups.map(({ name, rows }) => (
                    <div
                        className={cn(
                            'border-kit-line grid py-[calc(12*var(--kit-unit))] not-first:border-t',
                            isStacked
                                ? 'gap-[calc(8*var(--kit-unit))]'
                                : 'grid-cols-[calc(240*var(--kit-unit))_1fr] gap-[calc(20*var(--kit-unit))]',
                        )}
                        key={name}
                    >
                        <span
                            className={cn(
                                LETTERS,
                                'text-kit-ink leading-[1.3] font-bold',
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
                                    <span className="text-kit-ink font-semibold whitespace-nowrap">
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

import { directionOfText } from '@minomarkt/shared/isolated';

import { cn } from '~/lib/utils';

const LETTERS =
    'text-[length:max(var(--kit-letter-min),calc(22*var(--kit-fit-unit)))] font-bold';

interface ChipListProps {
    readonly isInline?: boolean;
    readonly names: readonly string[];
    readonly title: string;
}

export function ChipList({ isInline = false, names, title }: ChipListProps) {
    if (names.length === 0) {
        return null;
    }

    return (
        <div
            className={cn(
                'flex gap-[calc(12*var(--kit-fit-unit))]',
                isInline
                    ? 'flex-wrap items-center'
                    : 'flex-col pt-[calc(4*var(--kit-fit-unit))]',
            )}
        >
            <span className={cn(LETTERS, 'text-kit-quiet')}>{title}</span>
            <span className="flex flex-wrap gap-[calc(10*var(--kit-fit-unit))]">
                {names.map((name) => (
                    <span
                        className={cn(
                            LETTERS,
                            'rounded-pill border-[length:calc(2*var(--kit-unit))] border-kit-heading px-[calc(14*var(--kit-fit-unit))] py-[calc(6*var(--kit-fit-unit))] leading-[1.2] whitespace-nowrap text-kit-ink',
                        )}
                        key={name}
                    >
                        <bdi dir={directionOfText(name)}>{name}</bdi>
                    </span>
                ))}
            </span>
        </div>
    );
}

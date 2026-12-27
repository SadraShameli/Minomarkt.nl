import { DishLabel } from '@minomarkt/shared/values/catalogue';

import { LeafIcon } from '~/components/icons';
import { type Word, word } from '~/features/menu-designs/words';
import { cn } from '~/lib/utils';

export const LABEL_WORDS: Readonly<Record<DishLabel, Word>> = {
    [DishLabel.Spicy]: 'spicy',
    [DishLabel.Vegetarian]: 'vegetarian',
};

function PepperIcon({ className }: { readonly className: string }) {
    return (
        <svg
            aria-hidden
            className={className}
            fill="currentColor"
            viewBox="5.5 1.5 15.5 20"
        >
            <path d="M8.2 7.2c2.3-1.1 4.9.1 5.9 2.4 1.3 2.9 1.9 6.1 5.6 9.3.6.5.2 1.4-.6 1.4-6.4-.3-11.3-3.8-12.6-8.7-.5-1.8 0-3.6 1.7-4.4z" />
            <path d="M8.6 6.9c-.5-1.9.3-3.8 2-4.7l.8 1.4c-1.1.6-1.5 1.8-1.2 3z" />
        </svg>
    );
}

export function LabelIcon({
    className,
    label,
}: {
    readonly className: string;
    readonly label: DishLabel;
}) {
    return label === DishLabel.Vegetarian ? (
        <LeafIcon className={cn('text-kit-vegetarian', className)} />
    ) : (
        <PepperIcon className={cn('text-kit-accent', className)} />
    );
}

const SHOWN = [DishLabel.Vegetarian, DishLabel.Spicy];

export function Legend({ isFoot = false }: { readonly isFoot?: boolean }) {
    return (
        <span
            className={cn(
                'flex items-center gap-[calc(32*var(--kit-fit-unit))] text-[length:max(var(--kit-letter-min),calc(22*var(--kit-fit-unit)))] font-semibold text-kit-quiet',
                isFoot &&
                    'mt-auto gap-[calc(28*var(--kit-fit-unit))] pt-[calc(16*var(--kit-fit-unit))] font-medium',
            )}
        >
            {SHOWN.map((label) => (
                <span
                    className="inline-flex items-center gap-[calc(10*var(--kit-fit-unit))]"
                    key={label}
                >
                    <LabelIcon
                        className="size-[max(var(--kit-letter-min),calc(22*var(--kit-fit-unit)))]"
                        label={label}
                    />
                    {word(LABEL_WORDS[label])}
                </span>
            ))}
        </span>
    );
}

import { DishLabel } from '@minomarkt/shared/values/catalogue';

import { cn } from '~/lib/utils';

import { word } from '~/features/menu-designs/words';
import { LABEL_WORDS, LabelIcon } from './label-icon';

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

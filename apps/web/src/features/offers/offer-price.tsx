import { amountText } from '@minomarkt/shared/amounts';
import { useLocale } from 'next-intl';

import { OldPrice } from '~/features/menu';
import { cn } from '~/lib/utils';

export function OfferPrice({
    className,
    priceCents,
    wasCents,
}: {
    readonly className?: string;
    readonly priceCents: number;
    readonly wasCents: number | null;
}) {
    const locale = useLocale();

    return (
        <p
            className={cn(
                'flex flex-wrap items-baseline gap-x-[0.28em] leading-[1.1] font-extrabold tracking-[-0.02em] tabular-nums',
                className,
            )}
        >
            <span className="whitespace-nowrap" dir="ltr">
                {amountText(priceCents, { locale })}
            </span>
            <OldPrice cents={wasCents} className="text-[0.5em] opacity-80" />
        </p>
    );
}

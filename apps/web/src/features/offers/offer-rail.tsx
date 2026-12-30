import { useLocale, useTranslations } from 'next-intl';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { Swinging } from '~/components/motion/swinging';
import { Link } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { OfferDrawing } from './offer-drawing';
import { rangeText } from './offer-texts';
import { RollingPrice } from './rolling-price';
import type { ShownOffer } from './shown-offer';
import { TicketRow } from './ticket-row';

const TICKETS_IN_ROW = {
    1: 'desktop:grid-cols-1',
    2: 'desktop:grid-cols-2',
    3: 'desktop:grid-cols-3',
} as const;

export const MOST_TICKETS = 3;

function OfferTicket({ offer }: { readonly offer: ShownOffer }) {
    const t = useTranslations('offers');
    const locale = useLocale();
    const { dish, drawing, priceCents, wasCents } = offer;

    return (
        <Enter
            className="min-w-0 snap-start max-desktop:w-[min(78vw,340px)] max-desktop:flex-none"
            effect={EntranceEffect.Card}
            render={<li />}
        >
            <div
                className="relative grid h-full origin-top grid-cols-[minmax(0,1fr)_84px] items-center gap-4 rounded-b-[26px] bg-(--ticket) px-5.5 pt-10 pb-6 text-primary-950 desktop:grid-cols-[minmax(0,1fr)_clamp(72px,7vw,112px)] desktop:px-6.5 desktop:pt-12 desktop:pb-7"
                data-swings=""
                data-tone="light"
            >
                <div className="flex h-full flex-col gap-2 desktop:gap-2.5">
                    <p className="font-bold text-primary-800">
                        {unbroken(rangeText(offer, t, locale))}
                    </p>
                    <h3 className="text-[clamp(23px,2vw,32px)] leading-[1.05] font-extrabold tracking-[-0.02em] text-balance wrap-break-word">
                        <Link
                            className="after:absolute after:inset-0 hover:text-primary-700"
                            href={routes.dish(dish)}
                        >
                            {dish.name}
                        </Link>
                    </h3>
                    <RollingPrice
                        className="mt-auto text-[30px] desktop:text-[36px]"
                        priceCents={priceCents}
                        rolls="entering"
                        wasCents={wasCents}
                    />
                </div>
                <OfferDrawing name={drawing} />
            </div>
        </Enter>
    );
}

export function OfferRail({
    className,
    offers,
}: {
    readonly className?: string;
    readonly offers: readonly ShownOffer[];
}) {
    const shown = offers.slice(0, MOST_TICKETS);
    const row = Object.entries(TICKETS_IN_ROW).find(
        ([count]) => count === String(shown.length),
    )?.[1];

    return (
        <Swinging className={cn('relative -mx-(--rail-room)', className)}>
            <span className="absolute inset-x-0 top-0 z-1 h-5 ticket-rail desktop:h-6.5" />
            <TicketRow
                className={cn(
                    'flex snap-x scroll-px-(--rail-room) [scrollbar-width:none] gap-4 overflow-x-auto px-(--rail-room) pb-5 desktop:grid desktop:gap-8 desktop:overflow-visible desktop:pb-0',
                    row,
                )}
            >
                {shown.map((offer) => (
                    <OfferTicket key={offer.key} offer={offer} />
                ))}
            </TicketRow>
        </Swinging>
    );
}

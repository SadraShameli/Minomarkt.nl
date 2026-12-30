import { useLocale, useTranslations } from 'next-intl';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { Swinging } from '~/components/motion/swinging';
import { Card } from '~/components/ui/card';
import {
    Carousel,
    CarouselContent,
    CarouselItem,
} from '~/components/ui/carousel';
import { Link } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { OfferDrawing } from './offer-drawing';
import { rangeText } from './offer-texts';
import { RollingPrice } from './rolling-price';
import type { ShownOffer } from './shown-offer';

export const MOST_TICKETS = 3;

const PLAIN_ITEM = { 'aria-roledescription': undefined, role: undefined };

const WIDTHS: Readonly<Record<number, string>> = {
    1: 'desktop:w-full',
    2: 'desktop:w-[calc(50%-16px)]',
    3: 'desktop:w-[calc((100%-64px)/3)]',
};

function OfferTicket({ offer }: { readonly offer: ShownOffer }) {
    const t = useTranslations('offers');
    const locale = useLocale();
    const { dish, drawing, priceCents, wasCents } = offer;

    return (
        <Enter
            data-swings=""
            data-tone="light"
            effect={EntranceEffect.Card}
            render={
                <Card className="relative grid h-full origin-top grid-cols-[minmax(0,1fr)_84px] items-center gap-4 rounded-t-none rounded-b-[26px] bg-(--ticket) px-5.5 pt-10 pb-6 desktop:grid-cols-[minmax(0,1fr)_clamp(72px,7vw,112px)] desktop:data-[size=default]:rounded-t-none desktop:data-[size=default]:rounded-b-[26px] desktop:data-[size=default]:px-6.5 desktop:data-[size=default]:pt-12 desktop:data-[size=default]:pb-7" />
            }
        >
            <div className="flex h-full flex-col gap-2 desktop:gap-2.5">
                <p className="font-bold text-primary-800">
                    {unbroken(rangeText(offer, t, locale))}
                </p>
                <h3 className="text-[clamp(23px,2vw,32px)] leading-[1.05] font-extrabold tracking-[-0.02em] text-balance wrap-break-word">
                    <Link
                        className="after:absolute after:inset-0"
                        href={routes.dish(dish)}
                    >
                        <span className="link-line link-line-strong">
                            {dish.name}
                        </span>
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
        </Enter>
    );
}

export function OfferRail({
    label,
    offers,
}: {
    readonly label: string;
    readonly offers: readonly ShownOffer[];
}) {
    const shown = offers.slice(0, MOST_TICKETS);

    return (
        <Swinging className="relative">
            <span className="absolute -inset-x-(--rail-room) top-0 z-1 h-5 ticket-rail desktop:h-6.5" />
            <Carousel aria-label={label}>
                <CarouselContent
                    className="gap-4 pb-4 desktop:gap-8"
                    render={<ul />}
                >
                    {shown.map((offer) => (
                        <CarouselItem
                            {...PLAIN_ITEM}
                            className={cn(
                                'w-[min(78vw,340px)]',
                                WIDTHS[shown.length],
                            )}
                            key={offer.key}
                            render={<li />}
                        >
                            <OfferTicket offer={offer} />
                        </CarouselItem>
                    ))}
                </CarouselContent>
            </Carousel>
        </Swinging>
    );
}

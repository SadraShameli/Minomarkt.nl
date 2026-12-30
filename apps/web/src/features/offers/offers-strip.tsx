import { amountText } from '@minomarkt/shared/amounts';
import { useLocale, useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';

import type { DrawingName } from '~/components/drawings';
import { OrderBagBack } from '~/components/drawings/order-bag-back';
import { OrderBagFront } from '~/components/drawings/order-bag-front';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ButtonLink } from '~/components/page/button-link';
import { Panel, PanelTone } from '~/components/page/panels';
import { Card } from '~/components/ui/card';
import { routes } from '~/lib/routes';
import { cn } from '~/lib/utils';

import { DiscountBadge } from './discount-badge';
import { OfferDrawing } from './offer-drawing';
import { MOST_TICKETS, OfferRail } from './offer-rail';
import { whenText } from './offer-texts';
import { type Offers, readOffers } from './read-offers';
import { RollingPrice } from './rolling-price';
import { type ShownOffer, welcomeDrawing } from './shown-offer';
import { TableSeats } from './table-seats';

export const StripLook = {
    Bag: 'bag',
    Rail: 'rail',
    Table: 'table',
} as const;

export type StripLook = (typeof StripLook)[keyof typeof StripLook];

interface StripProps {
    readonly first: ShownOffer;
    readonly offers: Offers;
}

const CARD =
    'grid gap-0 overflow-clip rounded-[28px] p-0 desktop:items-center desktop:data-[size=default]:rounded-[44px] desktop:data-[size=default]:p-0';

const BAG = 'absolute -start-[28%] -bottom-[8%] h-auto w-[155%] max-w-none';
const FOOD =
    'absolute w-[52%] in-entering:animate-enter-move [--enter-time:900ms] [--enter-y:110px]';

const SEATS = 4;

function drawingsOnTable({ coming, running, welcome }: Offers): DrawingName[] {
    const seated = [...running, ...coming].slice(0, SEATS - (welcome ? 1 : 0));
    return [
        ...seated.map(({ drawing }) => drawing),
        ...(welcome ? [welcomeDrawing(seated)] : []),
    ];
}

function AllOffers({
    className,
    variant = 'dark',
}: {
    readonly className?: string;
    readonly variant?: 'dark' | 'outline';
}) {
    const t = useTranslations('offers');

    return (
        <ButtonLink
            className={className}
            href={routes.offers}
            variant={variant}
        >
            {t('all')}
        </ButtonLink>
    );
}

function TableStrip({ first, offers }: StripProps) {
    const { dish, percentHundredths, priceCents, wasCents } = first;

    return (
        <Enter
            effect={EntranceEffect.Card}
            render={
                <Card
                    className={cn(
                        CARD,
                        'bg-primary-200 desktop:grid-cols-[minmax(0,1fr)_minmax(0,420px)]',
                    )}
                />
            }
        >
            <div className="grid justify-items-start gap-3 px-6 pt-8 pb-5 desktop:gap-3.5 desktop:py-11 desktop:ps-16 desktop:pe-8">
                <DiscountBadge percentHundredths={percentHundredths} />
                <h2 className="text-[clamp(30px,3.4vw,54px)] leading-[1.05] font-extrabold tracking-[-0.02em] text-balance wrap-break-word">
                    {dish.name}
                </h2>
                <RollingPrice
                    className="text-[40px] desktop:text-[44px]"
                    priceCents={priceCents}
                    rolls="entering"
                    wasCents={wasCents}
                />
                <AllOffers className="mt-1" />
            </div>
            <div
                aria-hidden
                className="relative h-[190px] self-stretch overflow-clip desktop:h-auto desktop:min-h-[300px]"
            >
                <div className="absolute start-1/2 top-5 -ms-[190px] aspect-square w-[380px] turns-with-scroll [--table-start:-45deg] desktop:start-0 desktop:top-1/2 desktop:ms-0 desktop:-mt-[280px] desktop:w-[560px] desktop:[--table-start:225deg]">
                    <TableSeats
                        seats={drawingsOnTable(offers).map((name, place) => (
                            <OfferDrawing key={place} name={name} />
                        ))}
                    />
                </div>
            </div>
        </Enter>
    );
}

function BagStrip({ first, offers }: StripProps) {
    const t = useTranslations('offers');
    const locale = useLocale();
    const [front, back] = [...offers.running, ...offers.coming];

    return (
        <Enter
            effect={EntranceEffect.Card}
            render={
                <Card
                    className={cn(
                        CARD,
                        'bg-primary-300 px-6 desktop:grid-cols-[240px_minmax(0,1fr)] desktop:gap-x-13 desktop:data-[size=default]:px-13',
                    )}
                />
            }
        >
            <div className="grid justify-items-start gap-4 pt-8 pb-4 desktop:order-1 desktop:gap-4.5 desktop:py-11">
                <h2 className="text-[clamp(27px,3.6vw,56px)] leading-none font-extrabold tracking-[-0.025em] text-balance">
                    {t('bag')}
                </h2>
                <p className="text-[18px] leading-[1.4] desktop:text-[20px]">
                    {whenText(first, t, locale)}: {first.dish.name}{' '}
                    <b dir="ltr">{amountText(first.priceCents, { locale })}</b>
                </p>
                <AllOffers />
            </div>
            <div
                aria-hidden
                className="relative h-[230px] w-[190px] justify-self-center overflow-clip desktop:h-[330px] desktop:w-[250px] desktop:self-end"
            >
                <OrderBagBack className={BAG} />
                {back && (
                    <OfferDrawing
                        className={cn(
                            FOOD,
                            'start-[44%] top-[13%] rotate-8 [--enter-wait:450ms]',
                        )}
                        name={back.drawing}
                    />
                )}
                {front && (
                    <OfferDrawing
                        className={cn(
                            FOOD,
                            'start-[2%] top-[17%] -rotate-10 [--enter-wait:300ms]',
                        )}
                        name={front.drawing}
                    />
                )}
                <OrderBagFront className={BAG} />
            </div>
        </Enter>
    );
}

function RailStrip({ offers }: Pick<StripProps, 'offers'>) {
    const t = useTranslations('offers');
    const { coming, running, welcome } = offers;
    const tickets = [...running, ...coming].slice(0, MOST_TICKETS);

    return (
        <Enter
            data-tone={PanelTone.Dark}
            effect={EntranceEffect.Card}
            render={
                <Card className="gap-0 overflow-clip rounded-[28px] bg-primary-950 px-(--rail-room) pt-6 pb-8 text-white [--rail-dark:var(--color-primary-600)] [--rail-light:var(--color-primary-300)] [--rail-middle:var(--color-primary-400)] [--rail-room:24px] [--ticket:var(--color-primary-50)] focus-on-dark desktop:[--rail-room:56px] desktop:data-[size=default]:rounded-[44px] desktop:data-[size=default]:px-(--rail-room) desktop:data-[size=default]:pt-10 desktop:data-[size=default]:pb-14" />
            }
        >
            <OfferRail label={t('label')} offers={tickets} />
            <div className="mt-5 flex flex-wrap items-center justify-between gap-x-10 gap-y-5 desktop:mt-12">
                <h2 className="text-[clamp(28px,3vw,46px)] leading-none font-extrabold tracking-[-0.025em] text-balance">
                    {welcome
                        ? t('rail', {
                              amount: welcome.amount,
                              count: tickets.length,
                          })
                        : t('label')}
                </h2>
                <AllOffers variant="outline" />
            </div>
        </Enter>
    );
}

const STRIPS = {
    [StripLook.Bag]: BagStrip,
    [StripLook.Rail]: RailStrip,
    [StripLook.Table]: TableStrip,
} as const;

export async function OffersStrip({ look }: { readonly look: StripLook }) {
    const [offers, t] = await Promise.all([
        readOffers(),
        getTranslations('offers'),
    ]);
    const [first] = offers.running;
    if (first === undefined) {
        return null;
    }
    const Strip = STRIPS[look];

    return (
        <Panel
            className="[[data-tone=white]+&]:pt-(--radius-panel)"
            aria-label={look === StripLook.Rail ? undefined : t('label')}
            tone={look === StripLook.Rail ? PanelTone.Sand : PanelTone.White}
        >
            <Strip first={first} offers={offers} />
        </Panel>
    );
}

'use client';

import { dayOf } from '@minomarkt/shared/dates';
import { useLocale, useTranslations } from 'next-intl';

import { ButtonLink } from '~/components/page/button-link';
import { useClock } from '~/components/page/opening-status';
import {
    canBeOrdered,
    DishPhoto,
    OrderButton,
    useDishNow,
    useVisitor,
} from '~/features/menu';
import { Link } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { DiscountBadge } from './discount-badge';
import { validText } from './offer-texts';
import { RollingPrice } from './rolling-price';
import {
    daysBetween,
    lastDayOf,
    OfferPeriod,
    type ShownOffer,
} from './shown-offer';

export const PHOTO_ARRIVES =
    'motion-safe:in-data-turned:animate-enter-card [--enter-time:850ms] [--enter-y:80px]';

export const WORDS_ARRIVE =
    '[--enter-time:650ms] [&>*]:[--enter-y:34px] motion-safe:in-data-turned:[&>*]:animate-enter-move [&>:nth-child(2)]:[--enter-wait:70ms] [&>:nth-child(3)]:[--enter-wait:140ms] [&>:nth-child(4)]:[--enter-wait:210ms] [&>:nth-child(5)]:[--enter-wait:280ms]';

const USUAL_DAYS = 10;

function DaysLeft({ endsAt }: { readonly endsAt: string }) {
    const t = useTranslations('offers');
    const now = useClock();
    const last = lastDayOf(endsAt);
    const days = now === null ? USUAL_DAYS : daysBetween(dayOf(now), last);
    return (
        <span className={cn((now === null || days < 0) && 'invisible')}>
            {' '}
            {t('left', { days: Math.max(0, days) })}
        </span>
    );
}

export function OfferPanel({
    isFirst,
    offer,
}: {
    readonly isFirst: boolean;
    readonly offer: ShownOffer;
}) {
    const t = useTranslations('offers');
    const locale = useLocale();
    const { mayOrder } = useVisitor();
    const dish = useDishNow(offer.dish);
    const { endsAt, isRunning, percentHundredths, period } = offer;
    const address = routes.dish(dish);
    const mayBeOrdered = isRunning && mayOrder && canBeOrdered(dish);

    return (
        <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] items-center gap-4 desktop:gap-7">
            <Link
                aria-hidden
                className={cn(
                    PHOTO_ARRIVES,
                    'overflow-clip rounded-[24px] desktop:rounded-[32px]',
                )}
                href={address}
                tabIndex={-1}
            >
                <DishPhoto
                    isEarly={isFirst}
                    isFirst={isFirst}
                    photo={dish.photo}
                    sizes="(max-width: 50em) 42vw, 20vw"
                />
            </Link>
            <div
                className={cn(
                    WORDS_ARRIVE,
                    'grid justify-items-start gap-2.5 desktop:gap-3.5',
                )}
            >
                <DiscountBadge percentHundredths={percentHundredths} />
                <h2 className="text-[clamp(23px,2.1vw,34px)] leading-[1.05] font-extrabold tracking-[-0.02em] text-balance wrap-break-word">
                    <Link href={address}>
                        <span className="link-line link-line-strong">
                            {dish.name}
                        </span>
                    </Link>
                </h2>
                <RollingPrice
                    className="text-[clamp(36px,3.6vw,58px)]"
                    priceCents={offer.priceCents}
                    rolls="now"
                    wasCents={offer.wasCents}
                />
                <p className="text-15-16 leading-[1.4] [&>span]:max-[1181px]:block">
                    {unbroken(validText(offer, t, locale))}
                    {isRunning &&
                        endsAt !== null &&
                        period !== OfferPeriod.Day && (
                            <DaysLeft endsAt={endsAt} />
                        )}
                </p>
                {mayBeOrdered ? (
                    <OrderButton
                        className="max-desktop:w-full"
                        data-bar-rival=""
                        dish={dish}
                    />
                ) : (
                    <ButtonLink
                        className="max-desktop:w-full max-desktop:px-3"
                        href={address}
                        variant="dark"
                    >
                        {t('see')}
                    </ButtonLink>
                )}
            </div>
        </div>
    );
}

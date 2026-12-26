import type { ShopStatus } from '@minomarkt/shared/shapes/pickup';
import { DeliveryPlace } from '@minomarkt/shared/shapes/measuring';

import { type DrawingName, DRAWINGS } from '~/components/drawings';
import { Icon, IconName } from '~/components/icons';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { OpeningLayout, PageOpening } from '~/components/page/page-opening';
import type { TrailLink } from '~/components/page/trail';
import { DELIVERY_PLACE_MARK } from '~/features/measuring';
import { PickupText } from '~/features/pickup-status';
import { cn } from '~/lib/utils';

import { OpeningGlide } from './opening-glide';
import { OrderBag } from './order-bag';

interface CatalogueOpeningProps {
    readonly deliveryUrl: string;
    readonly drawings: readonly DrawingName[];
    readonly intro: string;
    readonly status: ShopStatus;
    readonly title: string;
    readonly trail: readonly TrailLink[];
}

const BAG_ROOM =
    'desktop:pr-[calc(var(--bag-width)+56px)] [--bag-width:clamp(92px,30vw,172px)] desktop:[--bag-width:clamp(170px,16vw,210px)]';

export function CatalogueOpening({
    deliveryUrl,
    drawings,
    intro,
    status,
    title,
    trail,
}: CatalogueOpeningProps) {
    const hasIntro = intro !== '';

    return (
        <PageOpening
            after={(beat) => (
                <Enter
                    beat={beat}
                    className={cn(
                        'mt-4 flex max-w-[calc(100%-var(--bag-width)-12px)] flex-col items-start gap-1.5 font-semibold max-desktop:text-[16px] max-desktop:leading-[1.3] desktop:mt-6 desktop:max-w-none desktop:gap-x-space-28 desktop:gap-y-0 min-[1341px]:flex-row min-[1341px]:flex-wrap min-[1341px]:items-center',
                        hasIntro
                            ? 'max-[599px]:min-h-[max(92px,calc(var(--bag-width)*1.17-42px))]'
                            : 'max-desktop:min-h-[92px]',
                    )}
                    effect={EntranceEffect.Rise}
                >
                    {status.pickupHours.length > 0 && (
                        <p className="flex items-start gap-2 desktop:items-center desktop:gap-space-10 min-[1001px]:max-[1141px]:min-h-[2lh]">
                            <Icon
                                className="mt-px size-[18px] flex-none desktop:mt-0 desktop:size-size-24"
                                name={IconName.Clock}
                            />
                            <span>
                                <PickupText status={status} />
                            </span>
                        </p>
                    )}
                    {deliveryUrl !== '' && (
                        <a
                            className="group inline-flex min-h-touch items-center gap-space-9 font-bold"
                            href={deliveryUrl}
                            rel="noopener"
                            target="_blank"
                            {...{
                                [DELIVERY_PLACE_MARK]: DeliveryPlace.Catalogue,
                            }}
                        >
                            <span className="link-line">Thuisbezorgd</span>
                            <Icon
                                className="size-size-18 transition-[translate] duration-450 ease-soft motion-safe:group-hover:translate-x-[0.14em] motion-safe:group-hover:-translate-y-[0.14em]"
                                name={IconName.Outward}
                            />
                        </a>
                    )}
                    <OpeningGlide title={title} />
                </Enter>
            )}
            className={cn(
                'min-h-0 pb-[26px] desktop:min-h-0 desktop:pb-space-60 low:pb-12 min-[1001px]:col-start-1 min-[1001px]:row-start-1 min-[1001px]:pl-(--side-room)',
                BAG_ROOM,
                !hasIntro &&
                    'max-desktop:[&_h1]:max-w-[calc(100%-var(--bag-width)-8px)] max-desktop:[&_h1]:[--title-inset:calc(2*var(--spacing-gutter)+var(--bag-width)+8px)]',
                hasIntro &&
                    'min-[600px]:max-desktop:[&_[data-slot=opening-text]]:max-w-[calc(100%-var(--bag-width)-24px)]',
            )}
            layout={OpeningLayout.Plain}
            picture={
                <OrderBag
                    dishes={drawings.map((name) => {
                        const { Picture } = DRAWINGS[name];
                        return { name, picture: <Picture /> };
                    })}
                />
            }
            text={intro}
            title={title}
            trail={trail}
        />
    );
}

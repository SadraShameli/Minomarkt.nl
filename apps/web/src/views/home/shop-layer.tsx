import { ShopMap } from '~/components/map/shop-map';
import { EntranceEffect } from '~/components/motion/effects';
import { OpeningHours } from '~/components/page/opening-hours';
import { orderingOffText } from '~/components/problem-text/checkout';
import { useShopWords } from '~/components/problem-text/shop-words';
import { cn } from '~/lib/utils';

import type { HomeShop } from './home-data';
import { HalfPagePhoto, LayerFacts, LayerText } from './layer-parts';
import { LateEntrance, LayerReveal } from './layer-reveal';
import { Layer } from './layers';
import { OpeningTitle } from './opening-title';

const SHOP_ANCHOR = 'onze-winkel';

const PANEL =
    'bg-primary-950 text-white focus-on-dark [--visit-photo:min(100%-var(--visit-rise)-48px,87.5vw)] [--visit-rise:96px] desktop:flex desktop:items-center narrow:[--visit-rise:136px] low:pt-[100px] lowest:pb-[132px] upright:pb-[70px]';

const PHOTO =
    'mb-[26px] [--photo-focus:39%_50%] desktop:end-0 desktop:mb-0 desktop:h-(--visit-photo) desktop:rounded-none desktop:rounded-es-[44px] desktop:[--photo-focus:67%_50%] upright:[--photo-focus:43%_50%]';

const TEXT =
    'mt-3.5 mb-4 max-w-[44ch] desktop:mt-[clamp(12px,1.8svh,22px)] desktop:mb-[clamp(14px,2svh,24px)] desktop:text-[20px] low:mt-2.5 low:mb-3 low:text-[18px] narrow:text-[18px]';

const FACTS =
    'desktop:mt-[calc(var(--fact-size)*0.36+clamp(16px,3.4svh,38px))] desktop:mb-[clamp(18px,3svh,40px)] lowest:mt-[calc(var(--fact-size)*0.36+14px)] lowest:mb-3.5 lowest:[--fact-size:52px] tablet:grid-flow-row tablet:grid-cols-2 tablet:gap-y-[calc(var(--fact-size)*0.36+10px)] upright:mb-12 upright:grid-flow-row upright:grid-cols-2 upright:gap-y-[calc(var(--fact-size)*0.36+10px)]';

const HOURS =
    'upright:[&_:is(td,tbody_th)]:h-19 [&_[aria-current=date]>*]:in-entering:animate-[entrance-today_900ms_var(--ease-soft)_800ms_backwards]';

const MAP =
    'mt-4 aspect-square desktop:absolute desktop:end-gutter desktop:bottom-16 desktop:mt-0 desktop:w-[clamp(296px,min(24vw,42svh),380px)] upright:top-[min(var(--visit-photo)-72px,100%-var(--map-size)-90px)] upright:bottom-auto upright:w-(--map-size) upright:[--map-size:min(50vw-var(--spacing-gutter)-24px,34svh)]';

export function ShopLayer({
    shop: { facts, photo, status, text },
}: {
    readonly shop: HomeShop;
}) {
    const words = useShopWords();
    const isTextOnly = photo === null;
    const sentences = [
        text,
        status === null || status.orderingOn
            ? ''
            : orderingOffText(status.reopensAt, words),
    ].filter(Boolean);
    if (isTextOnly && status === null && sentences.length === 0) {
        return null;
    }

    return (
        <Layer
            anchor={SHOP_ANCHOR}
            className={cn(
                PANEL,
                isTextOnly ? 'max-desktop:pt-below-97-112' : 'max-desktop:pt-0',
            )}
        >
            {photo && <HalfPagePhoto className={PHOTO} photo={photo} />}
            <div
                className={
                    isTextOnly
                        ? 'desktop:w-[calc(58vw-var(--spacing-gutter))]'
                        : 'desktop:w-[calc(50vw-var(--spacing-gutter)-56px)] narrow:w-[calc(50vw-var(--spacing-gutter)-32px)]'
                }
            >
                {status && <OpeningTitle status={status} />}
                <LayerText className={TEXT}>{sentences.join(' ')}</LayerText>
                <LayerFacts className={FACTS} facts={facts} />
                {status && (
                    <LayerReveal
                        className={HOURS}
                        effect={EntranceEffect.Table}
                    >
                        <OpeningHours
                            now={status.now}
                            pickupHours={status.pickupHours}
                            shopHours={status.shopHours}
                        />
                    </LayerReveal>
                )}
            </div>
            <LateEntrance
                className={cn(
                    MAP,
                    isTextOnly &&
                        'desktop:top-auto desktop:bottom-1/2 desktop:w-[min(34vw-var(--spacing-gutter),60svh)] desktop:translate-y-1/2',
                )}
            >
                <ShopMap
                    className="h-full desktop:h-full narrow:h-full large-text:h-full"
                    waitsForScroll
                />
            </LateEntrance>
        </Layer>
    );
}

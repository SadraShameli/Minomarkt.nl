import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';

import { NamedDrawing } from '~/components/drawings/named-drawing';
import { EntranceEffect } from '~/components/motion/effects';
import { SplitWords } from '~/components/motion/split-title';
import { Photo } from '~/components/photo/photo';
import { unbroken } from '~/lib/unbroken';

import { GoogleStars } from './google-stars';
import type { HomeQuote, HomeReviews } from './home-data';
import { DRAWING_POPS } from './layer-parts';
import { LayerReveal } from './layer-reveal';
import { Layer } from './layers';

const PHOTO_SIZES =
    '(max-width: 50em) calc(100vw - 40px), (max-width: 73.75em) calc(31.2vw - 49px), min(41vw - 55px, 535px)';
const PHOTO_SHAPE = 0.8;

const PANEL =
    'overflow-clip bg-primary-950 text-white focus-on-dark max-desktop:pb-[calc(var(--panel-end)+16px)] desktop:pb-40 low:pt-[104px] upright:pb-[70px]';

const GRID =
    'grid grid-cols-[minmax(0,1fr)] gap-4 desktop:min-h-[calc(100svh-324px)] desktop:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1fr)] desktop:grid-rows-[1fr_1fr] desktop:items-center desktop:gap-x-0 desktop:gap-y-5 narrow:grid-cols-[minmax(0,1.2fr)_minmax(0,1.1fr)_minmax(0,1.2fr)] low:min-h-[calc(100svh-270px)] low:gap-y-3.5 upright:min-h-[calc(100svh-202px)] upright:grid-cols-2 upright:grid-rows-[auto_auto_auto] upright:content-center upright:gap-x-7 upright:gap-y-12';

const TITLE =
    'relative -order-1 mb-1 text-[45px] leading-[0.94] font-extrabold tracking-[-0.03em] text-balance desktop:z-1 desktop:order-0 desktop:mb-0 desktop:ps-7 desktop:text-[clamp(40px,4.9vw,76px)] desktop:[grid-area:2/3] narrow:ps-5 narrow:text-[42px] upright:self-end upright:ps-0 upright:text-[clamp(56px,7.6vw,76px)] upright:[grid-area:1/2]';

const PHOTO =
    'relative h-[78vw] w-full overflow-clip rounded-corner-35-40 entering:animate-[enter-iris_1200ms_var(--ease-soft)_backwards] desktop:h-[min(66svh,620px)] desktop:w-[calc(100%-48px)] desktop:justify-self-center desktop:[grid-area:1/2/3/3] narrow:aspect-4/5 narrow:h-auto narrow:w-[calc(100%-28px)] low:h-[56svh] upright:aspect-3/4 upright:h-auto upright:w-full upright:[grid-area:1/1/3/2]';

const ITEM = [
    'relative w-[90%] origin-bottom-left rtl:origin-bottom-right rounded-corner-28-32 bg-white px-[18px] py-4 text-primary-950 [--review-drawing:58px] max-desktop:even:justify-self-end desktop:w-auto desktop:px-7 desktop:py-6 desktop:[--review-drawing:var(--spacing-size-74-86)] low:rounded-[26px] low:px-5 low:py-4 low:[--review-drawing:66px] upright:px-7 upright:py-8',
    'nth-1:bg-primary-200 desktop:nth-1:origin-bottom-right desktop:rtl:nth-1:origin-bottom-left desktop:nth-1:rounded-ee-[6px] desktop:nth-1:[grid-area:1/1] upright:nth-1:origin-bottom-left upright:rtl:nth-1:origin-bottom-right upright:nth-1:self-start upright:nth-1:rounded-ee-[32px] upright:nth-1:rounded-es-[6px] upright:nth-1:[grid-area:2/2]',
    'desktop:nth-2:rounded-es-[6px] desktop:nth-2:[grid-area:1/3] upright:nth-2:origin-top-right upright:rtl:nth-2:origin-top-left upright:nth-2:self-stretch upright:nth-2:rounded-se-[6px] upright:nth-2:rounded-es-[32px] upright:nth-2:[grid-area:3/1]',
    'desktop:nth-3:origin-right desktop:rtl:nth-3:origin-left desktop:nth-3:rounded-se-[6px] desktop:nth-3:[grid-area:2/1] upright:nth-3:origin-top-left upright:rtl:nth-3:origin-top-right upright:nth-3:self-stretch upright:nth-3:rounded-ss-[6px] upright:nth-3:rounded-se-[32px] upright:nth-3:[grid-area:3/2]',
    'entering:animate-reveal-drawing [--drawing-from:scale(0.5)] nth-2:[--drawing-wait:160ms]',
    DRAWING_POPS,
    '[&_[data-movement]>svg]:[--drawing-wait:150ms]',
].join(' ');

const DRAWING =
    'absolute end-6 -bottom-4 h-(--review-drawing) desktop:end-[30px] desktop:-bottom-[22px] low:end-6 low:-bottom-[18px] in-[li:first-child]:mb-space-8-9 in-[li:first-child]:h-[calc(var(--review-drawing)-11px)] [&_svg]:h-full [&_svg]:w-auto';

function ReviewItem({
    quote: { drawing, name, text },
}: {
    readonly quote: HomeQuote;
}) {
    return (
        <LayerReveal className={ITEM} data-drawing-area="" render={<li />}>
            <NamedDrawing className={DRAWING} name={drawing} />
            <blockquote
                lang={DEFAULT_LOCALE}
                className="mb-space-11-12 text-[16px] leading-[1.36] font-medium text-pretty desktop:text-[19px] low:mb-2 low:text-[16px] low:leading-[1.3] upright:text-[21px]"
            >
                <bdi>{unbroken(text)}</bdi>
            </blockquote>
            <cite className="block pe-[calc(var(--review-drawing)*0.8)] text-18-20 font-extrabold not-italic low:text-[17px]">
                {name}
            </cite>
        </LayerReveal>
    );
}

export function ReviewsLayer({
    reviews: { photo, quotes, rating },
}: {
    readonly reviews: HomeReviews;
}) {
    return (
        <Layer className={PANEL}>
            <div className={GRID}>
                {rating && (
                    <h2 className={TITLE}>
                        <GoogleStars widths={rating.starWidths} />
                        <LayerReveal
                            className="block"
                            effect={EntranceEffect.Title}
                            render={<span />}
                        >
                            <SplitWords>{rating.label}</SplitWords>
                        </LayerReveal>
                    </h2>
                )}
                {photo && (
                    <LayerReveal className={PHOTO}>
                        <Photo
                            boxShape={PHOTO_SHAPE}
                            photo={photo}
                            sizes={PHOTO_SIZES}
                        />
                    </LayerReveal>
                )}
                <ul className="contents">
                    {quotes.map((quote) => (
                        <ReviewItem key={quote.id} quote={quote} />
                    ))}
                </ul>
            </div>
        </Layer>
    );
}

import { EntranceEffect } from '~/components/motion/effects';
import { SplitWords } from '~/components/motion/split-title';
import { ActionButton } from '~/components/page/page-actions';
import { cn } from '~/lib/utils';

import type { HomeCatering } from './home-data';
import { HalfPagePhoto, LayerFacts, LayerText } from './layer-parts';
import { LayerReveal } from './layer-reveal';
import { Layer } from './layers';

const PANEL =
    'flex flex-col overflow-clip bg-white pb-[calc(var(--panel-end)+100lvh-100svh)] desktop:flex-row desktop:items-center low:pt-[108px] lowest:pt-[100px] lowest:pb-[132px]';

const PHOTO =
    'mb-[23px] flex-[1_0_46svh] desktop:start-0 desktop:mb-0 desktop:h-[calc(100%-144px)] desktop:rounded-none desktop:rounded-ee-[44px] desktop:[--photo-focus:50%_58%]';

const TITLE =
    'text-[clamp(39px,11.8vw,55px)] leading-[0.88] font-extrabold tracking-[-0.03em] text-balance desktop:text-[min(clamp(46px,min(7.2vw,11.6svh),118px),(50vw-var(--spacing-gutter)-56px)/6.05)] desktop:leading-[0.94] lowest:text-[min(7.2vw,10.6svh)]';

const TEXT =
    'mt-3 mb-4 max-w-[34ch] leading-[1.35] desktop:mt-[clamp(16px,3.4svh,32px)] desktop:mb-[clamp(18px,3.6svh,34px)] desktop:text-[clamp(19px,2.8svh,25px)]';

export function CateringLayer({
    catering: { facts, link, photo, text, title },
}: {
    readonly catering: HomeCatering;
}) {
    const isTextOnly = photo === null;

    return (
        <Layer
            className={cn(
                PANEL,
                isTextOnly
                    ? 'max-desktop:justify-center max-desktop:pt-below-97-112'
                    : 'max-desktop:pt-0',
            )}
        >
            {photo && <HalfPagePhoto className={PHOTO} photo={photo} />}
            <div
                className={cn(
                    'relative',
                    isTextOnly
                        ? 'desktop:w-[min(100%,760px)]'
                        : 'desktop:ms-auto desktop:w-[calc(50vw-var(--spacing-gutter)-56px)]',
                )}
            >
                {title !== '' && (
                    <LayerReveal
                        className={TITLE}
                        effect={EntranceEffect.Title}
                        render={<h2 />}
                    >
                        <SplitWords>{title}</SplitWords>
                    </LayerReveal>
                )}
                <LayerText className={TEXT}>{text}</LayerText>
                <LayerFacts
                    className="max-w-[30rem] desktop:mb-[clamp(18px,3.4svh,32px)] tablet:[--fact-size:58px]"
                    facts={facts}
                />
                {link && (
                    <LayerReveal
                        className="w-fit"
                        data-bar-rival=""
                        effect={EntranceEffect.Pop}
                    >
                        <ActionButton link={link} />
                    </LayerReveal>
                )}
            </div>
        </Layer>
    );
}

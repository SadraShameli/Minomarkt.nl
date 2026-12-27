import { useTranslations } from 'next-intl';

import { NamedDrawing } from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { SplitTitle } from '~/components/motion/split-title';
import type { MotionStyle } from '~/components/motion/timing';
import type { PageLink } from '~/components/page/arrow-link';
import { OpeningLayout, PageOpening } from '~/components/page/page-opening';
import { PanelTone } from '~/components/page/panels';
import type { TrailLink } from '~/components/page/trail';
import { cn } from '~/lib/utils';
import type { OpeningWords } from '~/views/parts/opening-of';

const PANEL = [
    'max-desktop:min-h-0 max-desktop:pb-[37px] desktop:pb-28 low:pb-24 lowest:pb-14',
    'desktop:landscape:grid desktop:landscape:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] desktop:landscape:items-center desktop:landscape:gap-x-10',
].join(' ');

const CONTENT = [
    '[&_[data-slot=opening-content]]:self-start',
    'max-desktop:[&_[data-slot=opening-content]]:contents desktop:portrait:[&_[data-slot=opening-content]]:contents',
    'desktop:landscape:[&_[data-slot=opening-content]]:@container desktop:landscape:[&_[data-slot=opening-content]]:[--title-inset:0px]',
    'max-desktop:[&_[data-slot=opening-introduction]]:contents desktop:portrait:[&_[data-slot=opening-introduction]]:contents low:[&_[data-slot=opening-introduction]]:mt-1.5',
    '[&_[data-slot=opening-text]]:order-2 max-desktop:[&_[data-slot=opening-text]]:mt-3 smallest:[&_[data-slot=opening-text]]:mt-[9px] desktop:portrait:[&_[data-slot=opening-text]]:mt-6',
].join(' ');

const ACTION = [
    '[&_:has(>[data-slot=page-action])]:relative [&_:has(>[data-slot=page-action])]:z-1 [&_:has(>[data-slot=page-action])]:order-3',
    'short:[&_:has(>[data-slot=page-action])]:mt-3.5 smallest:[&_:has(>[data-slot=page-action])]:mt-[11px] low:[&_:has(>[data-slot=page-action])]:mt-4',
    '[&_[data-slot=page-action]]:bg-primary-700 [&_[data-slot=page-action]:hover]:bg-primary-800',
    'max-desktop:[&_[data-slot=page-action]]:w-full short:[&_[data-slot=page-action]]:h-11',
].join(' ');

const PLACE = [
    'order-1 mt-space-14-16 grid min-h-size-130-150 flex-[1_1_170px] place-items-center [container-type:size] short:mt-[9px]',
    'max-desktop:min-h-0 max-desktop:flex-none max-desktop:justify-items-end max-desktop:[--discount-room:calc((100vw-2*var(--spacing-gutter))*0.73)]',
    'max-desktop:h-[clamp(62px,var(--discount-room),100svh-669px)] max-desktop:[@media(max-height:850px)]:h-[clamp(62px,max(var(--discount-room),100svh-565px),100svh-480px)]',
    'desktop:portrait:mt-10 desktop:landscape:mt-0 desktop:landscape:justify-items-end desktop:landscape:self-stretch',
].join(' ');

const SCENE =
    'relative h-[calc(var(--scene-height)*1em)] w-[calc(var(--scene-width)*1em)] text-[length:min(100cqw/var(--scene-width),100cqh/var(--scene-height))]';

function Discount({ amount }: { readonly amount: string | null }) {
    const t = useTranslations('cart.welcome');
    const length: MotionStyle = {
        '--discount-length': String(amount?.length ?? 1),
    };

    return (
        <div className={PLACE}>
            <div
                className={cn(
                    SCENE,
                    amount === null
                        ? '[--scene-height:0.92] [--scene-width:0.92]'
                        : '[--scene-height:1.56] [--scene-width:2.14]',
                )}
            >
                {amount !== null && (
                    <p
                        className="absolute end-0 bottom-[calc(100%-1.16em)] grid justify-items-end whitespace-nowrap text-primary-200"
                        style={length}
                    >
                        <Enter
                            beat={0}
                            className="me-[0.05em] block text-[length:min(1em,3.4em/var(--discount-length))] leading-[0.78] font-extrabold tracking-[-0.05em]"
                            effect={EntranceEffect.Rise}
                            render={<strong />}
                        >
                            {amount}
                        </Enter>
                        <SplitTitle
                            beat={0}
                            className="mt-[0.14em] block text-[0.416em] leading-[0.78] font-extrabold tracking-[-0.04em]"
                            render={<span />}
                        >
                            {t('discount')}
                        </SplitTitle>
                    </p>
                )}
                <Enter
                    aria-hidden
                    beat={0}
                    className="absolute start-0 bottom-0 w-[0.906em] [&_svg]:block [&_svg]:h-auto [&_svg]:w-full [&_svg]:drop-shadow-[0_28px_24px] [&_svg]:drop-shadow-primary-950/45"
                    data-drawing-area=""
                    effect={EntranceEffect.Drawing}
                >
                    <div data-drawing="">
                        <NamedDrawing name={DrawingName.AccountBurger} />
                    </div>
                </Enter>
            </div>
        </div>
    );
}

export function WelcomeOpening({
    amount,
    opening: { text, title },
    order,
    trail,
}: {
    readonly amount: string | null;
    readonly opening: OpeningWords;
    readonly order: PageLink;
    readonly trail: readonly TrailLink[];
}) {
    return (
        <PageOpening
            actions={[order]}
            className={cn(PANEL, CONTENT, ACTION)}
            layout={OpeningLayout.Plain}
            picture={<Discount amount={amount} />}
            text={text}
            title={title}
            tone={PanelTone.Dark}
            trail={trail}
        />
    );
}

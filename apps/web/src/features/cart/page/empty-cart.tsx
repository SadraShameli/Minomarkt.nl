import { useTranslations } from 'next-intl';

import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { Takeaway } from '~/components/drawings/takeaway';
import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ButtonLink } from '~/components/page/button-link';
import { PageTitle } from '~/components/page/page-title';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
} from '~/components/ui/empty';

import { CART_TITLE_ID } from './line-focus';

const [TITLE_BEAT, TEXT_BEAT, ACTION_BEAT, DRAWING_BEAT] = beatsOf([
    EntranceEffect.Title,
    EntranceEffect.Rise,
    EntranceEffect.Rise,
    EntranceEffect.Drawing,
]);

export function EmptyCart({ orderUrl }: { readonly orderUrl: string }) {
    const t = useTranslations('cart.empty');
    const shop = useTranslations('problems.shop');

    return (
        <Empty className="relative rounded-none bg-transparent p-0 desktop:grid desktop:grid-cols-[minmax(0,1fr)_auto] desktop:items-center desktop:gap-x-16 desktop:gap-y-8 desktop:p-0">
            <div className="self-start">
                <EmptyHeader>
                    <PageTitle
                        beat={TITLE_BEAT}
                        className="outline-none"
                        id={CART_TITLE_ID}
                        tabIndex={-1}
                        title={shop('cartEmpty')}
                    />
                    <Enter
                        beat={TEXT_BEAT}
                        className="mt-3 desktop:mt-6 desktop:text-[20px]"
                        effect={EntranceEffect.Rise}
                        render={<EmptyDescription />}
                    >
                        {t('text')}
                    </Enter>
                </EmptyHeader>
                <Enter
                    beat={ACTION_BEAT}
                    className="mt-4 desktop:mt-6"
                    effect={EntranceEffect.Rise}
                    render={<EmptyContent />}
                >
                    <ButtonLink href={orderUrl}>{t('button')}</ButtonLink>
                </Enter>
            </div>
            <Enter
                aria-hidden
                beat={DRAWING_BEAT}
                className="absolute end-0 -bottom-14 mb-0 w-[110px] rotate-5 drop-shadow-[0_10px_9px] drop-shadow-primary-950/26 desktop:relative desktop:bottom-auto desktop:me-[clamp(0px,6vw,96px)] desktop:mb-[calc(-40px-var(--spacing-panel))] desktop:w-[clamp(220px,min(26vw,42svh),380px)] desktop:self-end"
                data-drawing-area=""
                effect={EntranceEffect.Drawing}
                render={<EmptyMedia />}
            >
                <div data-drawing="">
                    <MovingDrawing
                        className="block [&_svg]:h-auto [&_svg]:w-full [&_svg]:drop-shadow-none"
                        movement={MovementName.Takeaway}
                    >
                        <Takeaway />
                    </MovingDrawing>
                </div>
            </Enter>
        </Empty>
    );
}

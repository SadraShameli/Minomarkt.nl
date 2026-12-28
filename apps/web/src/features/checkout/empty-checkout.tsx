import { useTranslations } from 'next-intl';

import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { Takeaway } from '~/components/drawings/takeaway';
import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ButtonLink } from '~/components/page/button-link';
import { PageTitle } from '~/components/page/page-title';

const [TITLE_BEAT, TEXT_BEAT, ACTION_BEAT, DRAWING_BEAT] = beatsOf([
    EntranceEffect.Title,
    EntranceEffect.Rise,
    EntranceEffect.Rise,
    EntranceEffect.Drawing,
]);

export function EmptyCheckout({ orderUrl }: { readonly orderUrl: string }) {
    const t = useTranslations();

    return (
        <div className="grid items-center gap-x-space-52-64 gap-y-space-26-32 desktop:grid-cols-[minmax(0,1fr)_auto] desktop:py-6">
            <div>
                <PageTitle
                    beat={TITLE_BEAT}
                    title={t('problems.shop.cartEmpty')}
                />
                <Enter
                    beat={TEXT_BEAT}
                    className="mt-3 mb-4 desktop:my-6 desktop:text-[20px]"
                    effect={EntranceEffect.Rise}
                    render={<p />}
                >
                    {t('checkout.empty')}
                </Enter>
                <Enter beat={ACTION_BEAT} effect={EntranceEffect.Rise}>
                    <ButtonLink href={orderUrl}>
                        {t('cart.empty.button')}
                    </ButtonLink>
                </Enter>
            </div>
            <Enter
                aria-hidden
                beat={DRAWING_BEAT}
                className="justify-self-end"
                data-drawing-area=""
                effect={EntranceEffect.Drawing}
            >
                <div data-drawing="">
                    <MovingDrawing
                        className="[&_svg]:h-auto [&_svg]:w-[calc(clamp(130px,19vw,260px)*var(--drawing-scale))] desktop:[&_svg]:me-[4vw]"
                        movement={MovementName.Takeaway}
                    >
                        <Takeaway />
                    </MovingDrawing>
                </div>
            </Enter>
        </div>
    );
}

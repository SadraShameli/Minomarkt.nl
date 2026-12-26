import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { Takeaway } from '~/components/drawings/takeaway';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ButtonLink } from '~/components/page/button-link';
import { PageTitle } from '~/components/page/page-title';

export function EmptyCheckout({ orderUrl }: { readonly orderUrl: string }) {
    return (
        <div className="grid items-center gap-x-space-64 gap-y-space-32 desktop:grid-cols-[minmax(0,1fr)_auto] desktop:py-6">
            <div>
                <PageTitle title="Je winkelmandje is leeg" />
                <p className="mt-3 mb-4 desktop:my-6 desktop:text-[20px]">
                    Voeg eerst producten toe aan je winkelmandje om af te
                    rekenen.
                </p>
                <ButtonLink href={orderUrl}>
                    Eten bestellen
                </ButtonLink>
            </div>
            <Enter
                aria-hidden
                className="justify-self-end"
                data-drawing-area=""
                effect={EntranceEffect.Drawing}
            >
                <div data-drawing="">
                    <MovingDrawing
                        className="[&_svg]:h-auto [&_svg]:w-[calc(clamp(130px,19vw,260px)*var(--drawing-scale))] desktop:[&_svg]:mr-[4vw]"
                        movement={MovementName.Takeaway}
                    >
                        <Takeaway />
                    </MovingDrawing>
                </div>
            </Enter>
        </div>
    );
}

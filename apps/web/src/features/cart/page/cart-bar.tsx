'use client';

import { amountText } from '@minomarkt/shared/amounts';
import type { Cents } from '@minomarkt/shared/shapes/basics';

import { PageBar } from '~/components/frame/page-bar';
import { ButtonLink } from '~/components/page/button-link';
import { GlidingNumber, Waiting, WaitingPart } from '~/components/page/waiting';
import { useCart } from '~/features/cart/cart-provider';
import { WaitingLink } from '~/features/cart/waiting-link';
import { useVisitor } from '~/features/menu';
import { routes } from '~/lib/routes';

export function CartBar({
    canCheckOut,
    totalCents,
}: {
    readonly canCheckOut: boolean;
    readonly totalCents: Cents;
}) {
    const { waitsForTotal } = useCart();
    const { mayOrder } = useVisitor();

    return (
        <PageBar
            aria-label="Overzicht"
            className="items-center gap-3.5 ps-space-20-24 desktop:gap-6 min-[1001px]:hidden"
        >
            <p className="text-14-15 leading-[1.15]">
                Totaal
                <strong className="block text-20-22 leading-[1.1] font-extrabold tabular-nums">
                    <Waiting isWaiting={waitsForTotal} render={<span />}>
                        <WaitingPart>
                            <GlidingNumber>
                                {amountText(totalCents)}
                            </GlidingNumber>
                        </WaitingPart>
                    </Waiting>
                </strong>
            </p>
            {mayOrder && canCheckOut && (
                <ButtonLink
                    as={WaitingLink}
                    className="h-size-44-52 px-space-21-26 text-16-18 max-[379px]:px-4 max-[379px]:text-[16px]"
                    href={routes.checkout.index}
                >
                    Naar afrekenen
                </ButtonLink>
            )}
        </PageBar>
    );
}

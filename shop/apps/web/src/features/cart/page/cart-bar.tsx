'use client';

import type { Cents } from '@minomarkt/shared/shapes/basics';

import { PageBar } from '~/components/frame/page-bar';
import { GlidingNumber, Waiting, WaitingPart } from '~/components/page/waiting';
import { buttonVariants } from '~/components/ui/button';
import { useVisitor } from '~/features/menu';
import { amountText } from '~/lib/dutch';
import { cn } from '~/lib/utils';

import { useCart } from '../cart-provider';
import { CHECKOUT_ADDRESS, WaitingLink } from '../waiting-link';

export function CartBar({
    canCheckOut,
    totalCents,
}: {
    readonly canCheckOut: boolean;
    readonly totalCents: Cents;
}) {
    const { isWaiting } = useCart();
    const { mayOrder } = useVisitor();

    return (
        <PageBar
            aria-label="Overzicht"
            className="items-center gap-3.5 pl-space-24 desktop:gap-6 min-[1001px]:hidden"
        >
            <p className="text-15 leading-[1.15]">
                Totaal
                <strong className="block text-22 leading-[1.1] font-extrabold tabular-nums">
                    <Waiting isWaiting={isWaiting} render={<span />}>
                        <WaitingPart>
                            <GlidingNumber>
                                {amountText(totalCents)}
                            </GlidingNumber>
                        </WaitingPart>
                    </Waiting>
                </strong>
            </p>
            {mayOrder && canCheckOut && (
                <WaitingLink
                    className={cn(
                        buttonVariants(),
                        'h-size-52 px-space-26 text-18 max-[379px]:px-4 max-[379px]:text-[16px]',
                    )}
                    href={CHECKOUT_ADDRESS}
                >
                    Naar afrekenen
                </WaitingLink>
            )}
        </PageBar>
    );
}

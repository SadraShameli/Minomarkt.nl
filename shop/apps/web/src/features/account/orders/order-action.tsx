import type { OrderView } from '@minomarkt/shared/shapes/order';
import Link from 'next/link';

import { buttonVariants } from '~/components/ui/button';
import { OrderAgainButton } from '~/features/order-again';

import { orderAddress } from '../frame/sections';
import { OrderStepToTake, stepToTake } from './order-summary';

const PAY_ADDRESS = '/afrekenen/order-pay/';

const LABELS: Readonly<
    Record<OrderStepToTake, { readonly long: string; readonly short: string }>
> = {
    [OrderStepToTake.Again]: { long: 'Opnieuw', short: 'Opnieuw' },
    [OrderStepToTake.Follow]: { long: 'Volg bestelling', short: 'Volg' },
    [OrderStepToTake.Look]: { long: 'Bekijk bestelling', short: 'Bekijk' },
    [OrderStepToTake.Pay]: { long: 'Nu betalen', short: 'Nu betalen' },
};

interface OrderActionProps {
    readonly className?: string;
    readonly isShort?: boolean;
    readonly isWhite?: boolean;
    readonly order: OrderView;
}

export function OrderAction({
    className,
    isShort = false,
    isWhite = false,
    order,
}: OrderActionProps) {
    const { number } = order;
    const step = stepToTake(order);
    const size = isShort ? 'sm' : 'default';
    const label = (
        <>
            {isShort ? LABELS[step].short : LABELS[step].long}
            {isShort && <span className="sr-only">: Bestelling #{number}</span>}
        </>
    );

    if (step === OrderStepToTake.Again) {
        return (
            <OrderAgainButton
                className={className}
                order={{ key: null, number }}
                size={size}
            >
                {label}
            </OrderAgainButton>
        );
    }

    const isPayment = step === OrderStepToTake.Pay;
    const usualVariant = isPayment ? 'default' : 'dark';

    return (
        <Link
            className={buttonVariants({
                className,
                size,
                variant: isWhite ? 'outline' : usualVariant,
            })}
            href={
                isPayment
                    ? `${PAY_ADDRESS}${encodeURIComponent(number)}/`
                    : orderAddress(number)
            }
            prefetch={isPayment ? false : undefined}
        >
            {label}
        </Link>
    );
}

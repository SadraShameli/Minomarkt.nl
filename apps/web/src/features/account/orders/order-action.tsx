import { ButtonLink } from '~/components/page/button-link';
import { orderAddress } from '~/features/account/frame/sections';
import { OrderAgainButton } from '~/features/order-again';
import { routes } from '~/lib/routes';

import { OrderStepToTake } from './order-step';
import type { ShownOrder } from './shown-orders';

interface OrderActionProps {
    readonly className?: string;
    readonly isShort?: boolean;
    readonly isWhite?: boolean;
    readonly order: Pick<ShownOrder, 'action' | 'number'>;
}

export function OrderAction({
    className,
    isShort = false,
    isWhite = false,
    order,
}: OrderActionProps) {
    const {
        action: { long, named, short, step },
        number,
    } = order;
    const size = isShort ? 'sm' : 'default';
    const label = isShort ? (
        <>
            {short}
            <span className="sr-only">: {named}</span>
        </>
    ) : (
        long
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
        <ButtonLink
            className={className}
            href={
                isPayment
                    ? routes.checkout.orderPay(number)
                    : orderAddress(number)
            }
            prefetch={isPayment ? false : undefined}
            size={size}
            variant={isWhite ? 'outline' : usualVariant}
        >
            {label}
        </ButtonLink>
    );
}

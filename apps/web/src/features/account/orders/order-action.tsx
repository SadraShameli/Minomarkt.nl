import type { OrderView } from '@minomarkt/shared/shapes/order';
import { useLocale, useTranslations } from 'next-intl';

import { ButtonLink } from '~/components/page/button-link';
import { orderAddress } from '~/features/account/frame/sections';
import { orderNumberText } from '~/features/account/order-number';
import { OrderAgainButton } from '~/features/order-again';
import { routes } from '~/lib/routes';

import { OrderStepToTake, stepToTake } from './order-summary';

const LABELS = {
    [OrderStepToTake.Again]: { long: 'again', short: 'again' },
    [OrderStepToTake.Follow]: { long: 'follow', short: 'followShort' },
    [OrderStepToTake.Look]: { long: 'look', short: 'lookShort' },
    [OrderStepToTake.Pay]: { long: 'pay', short: 'pay' },
} as const satisfies Readonly<
    Record<OrderStepToTake, { readonly long: string; readonly short: string }>
>;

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
    const t = useTranslations('account.orders');
    const locale = useLocale();
    const { number } = order;
    const step = stepToTake(order);
    const size = isShort ? 'sm' : 'default';
    const label = (
        <>
            {t(`actions.${isShort ? LABELS[step].short : LABELS[step].long}`)}
            {isShort && (
                <span className="sr-only">
                    : {t('number', { number: orderNumberText(number, locale) })}
                </span>
            )}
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

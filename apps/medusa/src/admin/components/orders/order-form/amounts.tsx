import { amountText } from '@minomarkt/shared/amounts';
import type { Amounts } from '@minomarkt/shared/shapes/amounts';
import { AmountPart } from '@minomarkt/shared/values/order';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Fact } from '~/admin/components/orders/order-section';

const HUNDREDTHS = 100;

const DISCOUNTS = [
    ['packageCents', 'package'],
    ['couponCents', 'coupon'],
    ['pointsCents', 'points'],
] as const;

function depositLabel({ lines }: Pick<Amounts, 'lines'>) {
    return lines.some(({ part }) => part === AmountPart.Deposit)
        ? 'order.deposit'
        : 'order.depositInside';
}

interface AmountFactsProps {
    readonly amounts: Amounts;
    readonly children?: ReactNode;
}

export function AmountFacts({ amounts, children }: AmountFactsProps) {
    const { t } = useTranslation('orders');
    const { depositCents, rates, total } = amounts;
    return (
        <dl className="flex flex-col gap-y-1">
            {children ??
                DISCOUNTS.filter(([column]) => total[column] > 0).map(
                    ([column, text]) => (
                        <Fact key={column} label={t(`order.columns.${text}`)}>
                            {amountText(-total[column])}
                        </Fact>
                    ),
                )}
            {depositCents > 0 && (
                <Fact label={t(depositLabel(amounts))}>
                    {amountText(depositCents)}
                </Fact>
            )}
            <Fact label={t('order.total')}>
                <strong>{amountText(total.netCents)}</strong>
            </Fact>
            {rates.map(({ netCents, part, vatCents, vatRate }) => (
                <Fact
                    key={`${part}-${vatRate}`}
                    label={t('order.vat', { rate: vatRate / HUNDREDTHS })}
                >
                    {t('refund.vatOf', {
                        amount: amountText(netCents),
                        vat: amountText(vatCents),
                    })}
                </Fact>
            ))}
        </dl>
    );
}

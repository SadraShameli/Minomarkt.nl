import { amountText } from '@minomarkt/emails/lib/dutch';
import type { Amounts } from '@minomarkt/shared/shapes/amounts';
import { useTranslation } from 'react-i18next';

import { Fact } from '../order-section.tsx';

const HUNDREDTHS = 100;

const DISCOUNTS = [
    ['packageCents', 'package'],
    ['couponCents', 'coupon'],
    ['pointsCents', 'points'],
] as const;

export function AmountFacts({ amounts }: { readonly amounts: Amounts }) {
    const { t } = useTranslation('orders');
    const { depositCents, rates, total } = amounts;
    return (
        <dl className="flex flex-col gap-y-1">
            {DISCOUNTS.filter(([column]) => total[column] > 0).map(
                ([column, text]) => (
                    <Fact key={column} label={t(`order.columns.${text}`)}>
                        {amountText(-total[column])}
                    </Fact>
                ),
            )}
            {depositCents > 0 && (
                <Fact label={t('order.deposit')}>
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

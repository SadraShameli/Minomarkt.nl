import { InlineTip, Text } from '@medusajs/ui';
import { amountText } from '@minomarkt/shared/amounts';
import { momentText } from '@minomarkt/shared/format';
import type { OrderLine } from '@minomarkt/shared/shapes/order';
import type {
    RefundPreview,
    StockAnswer,
} from '@minomarkt/shared/shapes/refund';
import { RefundWhat } from '@minomarkt/shared/shapes/refund';
import { AmountPart, RefundWay } from '@minomarkt/shared/values/order';
import { useTranslation } from 'react-i18next';

import { Fact } from '~/admin/components/orders/order-section';
import { moneyBackText } from '~/workflows/staff-orders/change-text';

const HUNDREDTHS = 100;

interface CheckProps {
    readonly lines: readonly OrderLine[];
    readonly preview: RefundPreview;
    readonly reason: string;
    readonly stock: readonly StockAnswer[];
}

export function Check({ lines, preview, reason, stock }: CheckProps) {
    const { t } = useTranslation('orders');
    const nameOf = (id: string): string =>
        lines.find((line) => line.id === id)?.name ?? '';
    const discountCents = preview.lines.reduce(
        (sum, { couponCents, packageCents, pointsCents }) =>
            sum + couponCents + packageCents + pointsCents,
        0,
    );
    const backInStock = preview.stockQuestions.filter((question) =>
        stock.some(
            (answer) =>
                answer.backInStock &&
                answer.lineId === question.lineId &&
                answer.choiceId === question.choiceId,
        ),
    );
    const waits = preview.payments.flatMap(
        ({ waitsUntil }) => waitsUntil ?? [],
    );
    const isByHand = preview.payments.some(
        ({ way }) => way === RefundWay.ByHand,
    );
    return (
        <div className="flex flex-col gap-y-4">
            <dl className="flex flex-col gap-y-2">
                {preview.target.what === RefundWhat.Amount
                    ? null
                    : preview.lines.map(
                          ({ lineId, netCents, part, pieces }) => (
                              <Fact
                                  key={`${lineId}-${part}`}
                                  label={
                                      part === AmountPart.Deposit
                                          ? t('refund.deposit', {
                                                name: nameOf(lineId),
                                            })
                                          : pieces === 0
                                            ? nameOf(lineId)
                                            : `${pieces}× ${nameOf(lineId)}`
                                  }
                              >
                                  {amountText(netCents)}
                              </Fact>
                          ),
                      )}
                {discountCents > 0 && (
                    <Fact label={t('refund.discounts')}>
                        {amountText(discountCents)}
                    </Fact>
                )}
                {preview.owedDifferenceCents > 0 && (
                    <Fact label={t('refundStates.difference')}>
                        {amountText(preview.owedDifferenceCents)}
                    </Fact>
                )}
                <Fact label={t('refund.total')}>
                    <strong>{amountText(preview.amountCents)}</strong>
                </Fact>
                {preview.rates.map(({ netCents, part, vatCents, vatRate }) => (
                    <Fact
                        key={`${part}-${vatRate}`}
                        label={t('refund.vat', {
                            rate: vatRate / HUNDREDTHS,
                        })}
                    >
                        {t('refund.vatOf', {
                            amount: amountText(netCents),
                            vat: amountText(vatCents),
                        })}
                    </Fact>
                ))}
                {preview.pointsGivenBack > 0 && (
                    <Fact label={t('refund.pointsBack')}>
                        {preview.pointsGivenBack}
                    </Fact>
                )}
                {preview.pointsTakenOff > 0 && (
                    <Fact label={t('refund.pointsOff')}>
                        {preview.pointsTakenOff}
                    </Fact>
                )}
                {preview.stockQuestions.length > 0 && (
                    <Fact label={t('refund.stock')}>
                        {backInStock.length === 0
                            ? t('refund.noStock')
                            : backInStock
                                  .map(
                                      ({ name, pieces }) =>
                                          `${pieces}× ${name}`,
                                  )
                                  .join(', ')}
                    </Fact>
                )}
                <Fact label={t('refund.way')}>
                    {moneyBackText(preview.payments)}
                </Fact>
                <Fact label={t('refund.stateAfter')}>
                    {t(`states.${preview.stateAfter}`)}
                </Fact>
                <Fact label={t('refund.reason')}>{reason}</Fact>
            </dl>
            {preview.cancelsOrder && (
                <InlineTip label={t('refund.warning')} variant="warning">
                    {t('refund.cancels')}
                </InlineTip>
            )}
            {isByHand && <Text size="small">{t('refund.giveYourself')}</Text>}
            {waits.map((until) => (
                <Text key={until} size="small">
                    {t('refund.waits', { time: momentText(until) })}
                </Text>
            ))}
            <Text size="small">
                {t(
                    preview.messages.length === 0
                        ? 'refund.noMessage'
                        : 'refund.message',
                )}
            </Text>
        </div>
    );
}

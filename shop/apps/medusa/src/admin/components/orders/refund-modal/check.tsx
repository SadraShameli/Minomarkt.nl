import { InlineTip, Text } from '@medusajs/ui';
import { amountText } from '@minomarkt/emails/lib/dutch';
import type { OrderLine } from '@minomarkt/shared/shapes/order';
import type {
    RefundPreview,
    StockAnswer,
} from '@minomarkt/shared/shapes/refund';
import { RefundWhat } from '@minomarkt/shared/shapes/refund';
import { AmountPart, RefundWay } from '@minomarkt/shared/values/order';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { moneyBackText } from '../../../../workflows/staff-orders/refund-text.ts';
import { momentText } from '../../../lib/moment-text.ts';

const HUNDREDTHS = 100;

interface CheckProps {
    readonly lines: readonly OrderLine[];
    readonly preview: RefundPreview;
    readonly reason: string;
    readonly stock: readonly StockAnswer[];
}

function Row({
    children,
    label,
}: {
    readonly children: ReactNode;
    readonly label: string;
}) {
    return (
        <div className="flex justify-between gap-x-4">
            <dt className="txt-small text-ui-fg-subtle">{label}</dt>
            <dd className="txt-small text-right">{children}</dd>
        </div>
    );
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
                              <Row
                                  key={`${lineId}-${part}`}
                                  label={
                                      part === AmountPart.Deposit
                                          ? t('refund.deposit', {
                                                name: nameOf(lineId),
                                            })
                                          : `${pieces}× ${nameOf(lineId)}`
                                  }
                              >
                                  {amountText(netCents)}
                              </Row>
                          ),
                      )}
                {discountCents > 0 && (
                    <Row label={t('refund.discounts')}>
                        {amountText(discountCents)}
                    </Row>
                )}
                {preview.owedDifferenceCents > 0 && (
                    <Row label={t('refundStates.difference')}>
                        {amountText(preview.owedDifferenceCents)}
                    </Row>
                )}
                <Row label={t('refund.total')}>
                    <strong>{amountText(preview.amountCents)}</strong>
                </Row>
                {preview.rates.map(({ netCents, part, vatCents, vatRate }) => (
                    <Row
                        key={`${part}-${vatRate}`}
                        label={t('refund.vat', {
                            rate: vatRate / HUNDREDTHS,
                        })}
                    >
                        {t('refund.vatOf', {
                            amount: amountText(netCents),
                            vat: amountText(vatCents),
                        })}
                    </Row>
                ))}
                {preview.pointsGivenBack > 0 && (
                    <Row label={t('refund.pointsBack')}>
                        {preview.pointsGivenBack}
                    </Row>
                )}
                {preview.pointsTakenOff > 0 && (
                    <Row label={t('refund.pointsOff')}>
                        {preview.pointsTakenOff}
                    </Row>
                )}
                {preview.stockQuestions.length > 0 && (
                    <Row label={t('refund.stock')}>
                        {backInStock.length === 0
                            ? t('refund.noStock')
                            : backInStock
                                  .map(
                                      ({ name, pieces }) =>
                                          `${pieces}× ${name}`,
                                  )
                                  .join(', ')}
                    </Row>
                )}
                <Row label={t('refund.way')}>
                    {moneyBackText(preview.payments)}
                </Row>
                <Row label={t('refund.stateAfter')}>
                    {t(`states.${preview.stateAfter}`)}
                </Row>
                <Row label={t('refund.reason')}>{reason}</Row>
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

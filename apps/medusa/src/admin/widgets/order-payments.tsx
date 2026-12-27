import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type { AdminOrder, DetailWidgetProps } from '@medusajs/framework/types';
import { Button, Text } from '@medusajs/ui';
import { PAY_METHOD_NAMES } from '@minomarkt/emails/lib/names';
import { PAYMENT_TEXTS } from '@minomarkt/emails/lib/order-texts';
import { amountText } from '@minomarkt/shared/amounts';
import { dayText, momentText } from '@minomarkt/shared/format';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import {
    PaymentPurpose,
    RefundPurpose,
    RefundSource,
    RefundState,
    RefundWay,
} from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { OwnerOnly } from '~/admin/components/access/owner-only';
import {
    hasFailedRefund,
    hasMoneyBack,
    type WindowAction,
} from '~/admin/components/orders/order-actions';
import { OrderSection } from '~/admin/components/orders/order-section';
import {
    type OpenWindow,
    OrderWindows,
} from '~/admin/components/orders/order-windows';
import {
    actionsFor,
    OrderAction,
    whyNotNow,
} from '~/admin/lib/orders/actions-per-state';
import { useNow } from '~/admin/lib/orders/use-order';

const NO_ANSWER_AFTER_MS = 20 * 60_000;
const BETWEEN = ' · ';

const MONEY_ACTIONS: readonly WindowAction[] = [
    OrderAction.Refund,
    OrderAction.RefundAgain,
    OrderAction.RecordRefund,
];

type Refund = OrderForStaff['refunds'][number];

function Row({
    amount,
    children,
    title,
}: {
    readonly amount: string;
    readonly children?: ReactNode;
    readonly title: string;
}) {
    return (
        <li className="flex justify-between gap-x-4 border-b pb-3">
            <div>
                <Text size="small" weight="plus">
                    {title}
                </Text>
                {children}
            </div>
            <Text className="whitespace-nowrap" size="small">
                {amount}
            </Text>
        </li>
    );
}

function useRefundText() {
    const now = useNow();
    const { t } = useTranslation('orders');
    return ({ at, state, triedAgainAt, way }: Refund): string => {
        switch (state) {
            case RefundState.Requested: {
                return t(
                    now.getTime() - Date.parse(at) > NO_ANSWER_AFTER_MS
                        ? 'refundStates.requestedLong'
                        : 'refundStates.requested',
                );
            }
            case RefundState.Waiting: {
                return t('refundStates.waiting', {
                    time: momentText(triedAgainAt ?? at),
                });
            }
            case RefundState.Done: {
                return t(
                    way === RefundWay.ByHand
                        ? 'refundStates.byHand'
                        : 'refundStates.done',
                );
            }
            case RefundState.AtMollie:
            case RefundState.Failed: {
                return t(`refundStates.${state}`);
            }
        }
    };
}

function RefundRow({ refund }: { readonly refund: Refund }) {
    const { t } = useTranslation('orders');
    const textOf = useRefundText();
    const { amountCents, at, ofReturnedPayment, person, purpose, reason } =
        refund;
    const isOutside = refund.source === RefundSource.MollieScreen;
    const title = t(
        ofReturnedPayment
            ? 'refundStates.sentBack'
            : isOutside
              ? 'refundStates.outside'
              : purpose === RefundPurpose.Difference
                ? 'refundStates.difference'
                : 'order.refund',
    );
    return (
        <Row amount={amountText(-amountCents)} title={title}>
            <Text size="small">{textOf(refund)}</Text>
            {reason !== '' && <Text size="small">{reason}</Text>}
            <Text className="text-ui-fg-subtle" size="small">
                {[
                    momentText(at),
                    ...(isOutside ? [] : [person?.name ?? t('order.system')]),
                ].join(BETWEEN)}
            </Text>
        </Row>
    );
}

function Payments({ order }: { readonly order: OrderForStaff }) {
    const { t } = useTranslation('orders');
    const { cash, chargebacks, payments, refunds } = order;
    return (
        <ul className="flex flex-col gap-y-3">
            {payments.map((payment) => (
                <Row
                    amount={amountText(payment.amountCents)}
                    key={payment.id}
                    title={[
                        PAYMENT_TEXTS[payment.state],
                        ...(payment.method === null
                            ? []
                            : [PAY_METHOD_NAMES[payment.method]]),
                    ].join(BETWEEN)}
                >
                    {payment.purpose === PaymentPurpose.Difference && (
                        <Text size="small">{t('refundStates.difference')}</Text>
                    )}
                    <Text className="text-ui-fg-subtle" size="small">
                        {[
                            momentText(payment.paidAt ?? payment.startedAt),
                            ...(payment.mollieNumber === null
                                ? []
                                : [
                                      t('order.mollieNumber', {
                                          number: payment.mollieNumber,
                                      }),
                                  ]),
                        ].join(BETWEEN)}
                    </Text>
                </Row>
            ))}
            {cash.map(
                ({ amountCents, id, person, receivedAt, takenBackAt }) => (
                    <Row
                        amount={amountText(amountCents)}
                        key={id}
                        title={t('order.cash')}
                    >
                        <Text className="text-ui-fg-subtle" size="small">
                            {[
                                momentText(receivedAt),
                                person?.name ?? t('order.system'),
                            ].join(BETWEEN)}
                        </Text>
                        {takenBackAt !== null && (
                            <Text size="small">
                                {t('order.cashTakenBack', {
                                    time: momentText(takenBackAt),
                                })}
                            </Text>
                        )}
                    </Row>
                ),
            )}
            {refunds.map((refund) => (
                <RefundRow key={refund.id} refund={refund} />
            ))}
            {chargebacks.map(({ amountCents, id, on, reversedOn }) => (
                <Row
                    amount={amountText(-amountCents)}
                    key={id}
                    title={t('order.chargeback', { day: dayText(on) })}
                >
                    {reversedOn !== null && (
                        <Text size="small">
                            {t('order.chargebackReversed', {
                                day: dayText(reversedOn),
                            })}
                        </Text>
                    )}
                </Row>
            ))}
        </ul>
    );
}

function MoneyButtons({ order }: { readonly order: OrderForStaff }) {
    const [opened, setOpened] = useState<OpenWindow | null>(null);
    const now = useNow();
    const { t } = useTranslation('orders');
    const possible = actionsFor(
        order.state,
        Role.Owner,
        hasFailedRefund(order),
        hasMoneyBack(order),
    );
    return (
        <div className="flex flex-wrap items-center gap-2">
            {MONEY_ACTIONS.filter((action) => possible.includes(action)).map(
                (action) => {
                    const reason = whyNotNow(action, order, now);
                    return (
                        <div className="flex items-center gap-x-2" key={action}>
                            <Button
                                disabled={reason !== null}
                                onClick={() =>
                                    setOpened({ action, orderId: order.id })
                                }
                                size="small"
                                variant="secondary"
                            >
                                {t(`actions.${action}`)}
                            </Button>
                            {reason !== null && (
                                <Text
                                    className="text-ui-fg-subtle"
                                    size="small"
                                >
                                    {t(reason.key, reason.values ?? {})}
                                </Text>
                            )}
                        </div>
                    );
                },
            )}
            <OrderWindows onClose={() => setOpened(null)} window={opened} />
        </div>
    );
}

export default function OrderPayments({
    data: { id },
}: DetailWidgetProps<AdminOrder>) {
    const { t } = useTranslation('orders');
    return (
        <OrderSection orderId={id} title="payments">
            {(order) => {
                const { cash, chargebacks, payments, refunds } = order;
                const rows = [cash, chargebacks, payments, refunds];
                return (
                    <>
                        {rows.every(({ length }) => length === 0) ? (
                            <Text size="small">{t('order.noPayments')}</Text>
                        ) : (
                            <Payments order={order} />
                        )}
                        {order.toCollectCents > 0 && (
                            <Text size="small" weight="plus">
                                {t('board.toCollect', {
                                    amount: amountText(order.toCollectCents),
                                })}
                            </Text>
                        )}
                        <OwnerOnly>
                            <MoneyButtons order={order} />
                        </OwnerOnly>
                    </>
                );
            }}
        </OrderSection>
    );
}

export const config = defineWidgetConfig({
    id: 'order-payments',
    zone: 'order.details.side',
});

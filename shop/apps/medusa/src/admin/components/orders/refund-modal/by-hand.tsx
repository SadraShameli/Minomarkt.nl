import { Button, Drawer, Input, Label, Text } from '@medusajs/ui';
import { amountText } from '@minomarkt/shared/amounts';
import { dayOf } from '@minomarkt/shared/dates';
import {
    Day,
    LONGEST_REASON,
    Reason,
} from '@minomarkt/shared/shapes/basics';
import { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ORDER_ADDRESSES } from '~/admin/lib/orders/api';
import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { readCents } from './target.ts';

interface ByHandProps {
    readonly onClose: () => void;
    readonly onRecorded: (order: OrderForStaff) => void;
    readonly order: OrderForStaff;
    readonly refundId: string | null;
}

function startAmount(
    { leftToRefundCents, refunds }: OrderForStaff,
    refundId: string | null,
): string {
    const failed = refunds.find(({ id }) => id === refundId);
    const cents = Math.min(
        failed?.amountCents ?? leftToRefundCents,
        leftToRefundCents,
    );
    return amountText(cents).replace(/[^\d,]/g, '');
}

export function ByHand({
    onClose,
    onRecorded,
    order,
    refundId,
}: ByHandProps) {
    const id = useId();
    const [amount, setAmount] = useState(() => startAmount(order, refundId));
    const [day, setDay] = useState(() => dayOf(new Date()));
    const [reason, setReason] = useState('');
    const { isRunning, run } = useConfirmedAction();
    const { t } = useTranslation('orders');
    const amountCents = readCents(amount);
    const isFilled =
        amountCents !== null &&
        amountCents > 0 &&
        amountCents <= order.leftToRefundCents &&
        Day.safeParse(day).success &&
        day <= dayOf(new Date()) &&
        Reason.safeParse(reason).success;

    async function record(): Promise<void> {
        const recorded = await run({
            address: ORDER_ADDRESSES.refund(order.id),
            body: {
                amountCents,
                day,
                reason,
                triesAgain: refundId,
                work: 'by_hand',
            },
            title: t('actions.record_refund'),
        });
        if (recorded.isDone) {
            onRecorded(OrderForStaff.parse(recorded.answer));
        }
    }

    return (
        <Drawer onOpenChange={(open) => !open && onClose()} open>
            <Drawer.Content>
                <Drawer.Header>
                    <Drawer.Title>{t('byHand.title')}</Drawer.Title>
                    <Drawer.Description>
                        {t('byHand.explanation')}
                    </Drawer.Description>
                </Drawer.Header>
                <Drawer.Body className="flex flex-col gap-y-4">
                    <div className="flex flex-col gap-y-2">
                        <Label htmlFor={`${id}-amount`} size="small">
                            {t('refund.amount')}
                        </Label>
                        <Input
                            aria-describedby={`${id}-most`}
                            id={`${id}-amount`}
                            inputMode="decimal"
                            onChange={({ target }) => setAmount(target.value)}
                            value={amount}
                        />
                        <Text
                            className="text-ui-fg-subtle"
                            id={`${id}-most`}
                            size="small"
                        >
                            {t('refund.most', {
                                amount: amountText(order.leftToRefundCents),
                            })}
                        </Text>
                    </div>
                    <div className="flex flex-col gap-y-2">
                        <Label htmlFor={`${id}-day`} size="small">
                            {t('byHand.day')}
                        </Label>
                        <Input
                            id={`${id}-day`}
                            max={dayOf(new Date())}
                            onChange={({ target }) => setDay(target.value)}
                            type="date"
                            value={day}
                        />
                    </div>
                    <div className="flex flex-col gap-y-2">
                        <Label htmlFor={`${id}-reason`} size="small">
                            {t('refund.reason')}
                        </Label>
                        <Input
                            id={`${id}-reason`}
                            maxLength={LONGEST_REASON}
                            onChange={({ target }) => setReason(target.value)}
                            value={reason}
                        />
                    </div>
                </Drawer.Body>
                <Drawer.Footer>
                    <Drawer.Close asChild>
                        <Button variant="secondary">{t('refund.back')}</Button>
                    </Drawer.Close>
                    <Button
                        disabled={!isFilled}
                        isLoading={isRunning}
                        onClick={() => void record()}
                    >
                        {t('byHand.record')}
                    </Button>
                </Drawer.Footer>
            </Drawer.Content>
        </Drawer>
    );
}

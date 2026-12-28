import { Input, Label, Text, toast } from '@medusajs/ui';
import { dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { LONGEST_SHORT_REASON } from '@minomarkt/shared/values/lengths';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { FormDrawer } from '~/admin/components/orders/form-drawer';
import { Refusal } from '~/admin/components/problem-text/orders';
import {
    ORDER_ADDRESSES,
    type OrderRefusal,
    refusalOf,
} from '~/admin/lib/orders/api';
import { useOrderAnswer } from '~/admin/lib/orders/use-order-answer';
import type { BoardTabProps } from '~/admin/routes/afhalen/board/board-frame';

import { AffectedOrders } from './affected-orders';

interface CloseDayProps extends BoardTabProps {
    readonly day: string;
    readonly onClose: () => void;
}

function dayRefusalOf(
    problem: ShopProblem | null,
    isUnanswered: boolean,
): OrderRefusal {
    const refusal = refusalOf(problem, isUnanswered);
    return problem?.code === ProblemCode.NotPossibleNow
        ? { ...refusal, key: 'days.notPossible' }
        : refusal;
}

export function CloseDay({ day: first, onClose, onOpen }: CloseDayProps) {
    const id = useId();
    const [day, setDay] = useState(first);
    const [reason, setReason] = useState('');
    const [closedAlready, setClosedAlready] = useState('');
    const [refusal, setRefusal] = useState<OrderRefusal | null>(null);
    const { isRunning, run } = useConfirmedAction();
    const { refresh } = useOrderAnswer();
    const { t } = useTranslation('orders');

    function refuse(problem: ShopProblem | null, isUnanswered: boolean): void {
        refresh();
        if (problem?.code === ProblemCode.AlreadyDone) {
            setClosedAlready(day);
        } else {
            setRefusal(dayRefusalOf(problem, isUnanswered));
        }
    }

    async function close(): Promise<void> {
        setClosedAlready('');
        setRefusal(null);
        const { isDone } = await run({
            address: ORDER_ADDRESSES.closeDay(day),
            body: { reason },
            cancelText: t('cancel.back'),
            confirmText: t('days.closeConfirm'),
            onRefused: refuse,
            title: t('days.closeTitle'),
        });
        if (isDone) {
            refresh();
            toast.success(t('days.wasClosed'));
            onClose();
        }
    }

    return (
        <FormDrawer
            description={t('days.closeExplanation')}
            isReady={day !== ''}
            isRunning={isRunning}
            isTyped={reason.trim() !== ''}
            onClose={onClose}
            onSave={close}
            saveText={t('days.close')}
            title={t('days.closeTitle')}
        >
            <Refusal refusal={refusal} />
            <div className="flex flex-col gap-y-2">
                <Label htmlFor={`${id}-day`} size="small" weight="plus">
                    {t('days.day')}
                </Label>
                <Input
                    id={`${id}-day`}
                    min={dayOf(new Date())}
                    onChange={({ target }) => setDay(target.value)}
                    type="date"
                    value={day}
                />
            </div>
            <div className="flex flex-col gap-y-2">
                <Label htmlFor={`${id}-reason`} size="small" weight="plus">
                    {t('refund.reason')}
                </Label>
                <Input
                    aria-describedby={`${id}-hint`}
                    id={`${id}-reason`}
                    maxLength={LONGEST_SHORT_REASON}
                    onChange={({ target }) => setReason(target.value)}
                    value={reason}
                />
                <Text id={`${id}-hint`} size="small">
                    {t('days.reasonHint')}
                </Text>
            </div>
            {closedAlready !== '' && (
                <>
                    <Text role="alert" size="small" weight="plus">
                        {t('days.alreadyClosed')}
                    </Text>
                    <AffectedOrders
                        day={closedAlready}
                        onOpen={(window) => {
                            onClose();
                            onOpen(window);
                        }}
                    />
                </>
            )}
        </FormDrawer>
    );
}

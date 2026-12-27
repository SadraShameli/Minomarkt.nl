import { Label, Textarea, toast } from '@medusajs/ui';
import { Reason } from '@minomarkt/shared/shapes/basics';
import { LONGEST_REASON } from '@minomarkt/shared/values/lengths';
import type { OrderState } from '@minomarkt/shared/values/order';
import { CORRECT_STEPS } from '@minomarkt/shared/values/order-steps';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { ORDER_ADDRESSES } from '~/admin/lib/orders/api';
import { useOrderAnswer } from '~/admin/lib/orders/use-order-answer';

import { FormDrawer } from './form-drawer';

interface CorrectStepProps {
    readonly onClose: () => void;
    readonly orderId: string;
    readonly state: OrderState;
}

export function CorrectStep({ onClose, orderId, state }: CorrectStepProps) {
    const id = useId();
    const [reason, setReason] = useState('');
    const { isRunning, run } = useConfirmedAction();
    const { refuse, takeAnswer } = useOrderAnswer();
    const { t } = useTranslation('orders');
    const [before] = CORRECT_STEPS[state];
    if (before === undefined) {
        return null;
    }
    const to = t(`states.${before}`);

    async function correct(): Promise<void> {
        const corrected = await run({
            address: ORDER_ADDRESSES.correctStep(orderId),
            body: { reason, seenState: state },
            cancelText: t('cancel.back'),
            confirmText: t('correct.confirm', { to }),
            onRefused: refuse,
            title: t('correct.title'),
        });
        if (corrected.isDone) {
            takeAnswer(corrected.answer);
            toast.success(t('answers.corrected'));
        }
        if (!('isCancelled' in corrected)) {
            onClose();
        }
    }

    return (
        <FormDrawer
            description={t('correct.explanation', {
                from: t(`states.${state}`),
                to,
            })}
            isReady={Reason.safeParse(reason).success}
            isRunning={isRunning}
            isTyped={reason.trim() !== ''}
            onClose={onClose}
            onSave={correct}
            saveText={t('correct.next')}
            title={t('correct.title')}
        >
            <div className="flex flex-col gap-y-2">
                <Label htmlFor={id} size="small" weight="plus">
                    {t('refund.reason')}
                </Label>
                <Textarea
                    id={id}
                    maxLength={LONGEST_REASON}
                    onChange={({ target }) => setReason(target.value)}
                    required
                    value={reason}
                />
            </div>
        </FormDrawer>
    );
}

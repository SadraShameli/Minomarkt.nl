import { Button, Drawer, Label, Textarea, toast } from '@medusajs/ui';
import { LONGEST_REASON, Reason } from '@minomarkt/shared/shapes/basics';
import type { OrderState } from '@minomarkt/shared/values/order';
import { CORRECT_STEPS } from '@minomarkt/shared/values/order-steps';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ORDER_ADDRESSES } from '../../lib/orders/api.ts';
import { useOrderAnswer } from '../../lib/orders/use-order-answer.ts';
import { useConfirmedAction } from '../access/use-confirmed-action.tsx';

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
        <Drawer onOpenChange={(open) => !open && onClose()} open>
            <Drawer.Content>
                <Drawer.Header>
                    <Drawer.Title>{t('correct.title')}</Drawer.Title>
                    <Drawer.Description>
                        {t('correct.explanation', {
                            from: t(`states.${state}`),
                            to,
                        })}
                    </Drawer.Description>
                </Drawer.Header>
                <Drawer.Body className="flex flex-col gap-y-2">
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
                </Drawer.Body>
                <Drawer.Footer>
                    <Drawer.Close asChild>
                        <Button variant="secondary">{t('refund.back')}</Button>
                    </Drawer.Close>
                    <Button
                        disabled={!Reason.safeParse(reason).success}
                        isLoading={isRunning}
                        onClick={() => void correct()}
                    >
                        {t('correct.next')}
                    </Button>
                </Drawer.Footer>
            </Drawer.Content>
        </Drawer>
    );
}

import { Button, Drawer, Text, toast } from '@medusajs/ui';
import { pickupText } from '@minomarkt/emails/lib/dutch';
import { dayOf, momentOf } from '@minomarkt/shared/dates';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
    ORDER_ADDRESSES,
    type OrderRefusal,
    refusalOf,
} from '~/admin/lib/orders/api';
import { useOrderAnswer } from '~/admin/lib/orders/use-order-answer';

import { useConfirmedAction } from '../access/use-confirmed-action.tsx';
import { Pickup } from './order-form/pickup.tsx';
import { Refusal } from './refund-modal/refusal.tsx';

interface MoveDrawerProps {
    readonly onClose: () => void;
    readonly order: Pick<OrderForStaff, 'id' | 'number' | 'pickup' | 'state'>;
}

export function MoveDrawer({ onClose, order }: MoveDrawerProps) {
    const { number, pickup, state } = order;
    const today = dayOf(new Date());
    const [day, setDay] = useState(
        pickup !== null && pickup.day > today ? pickup.day : today,
    );
    const [chosen, setChosen] = useState<ChosenTime | null>(null);
    const [refusal, setRefusal] = useState<OrderRefusal | null>(null);
    const { isRunning, run } = useConfirmedAction();
    const { refresh, takeAnswer } = useOrderAnswer();
    const { t } = useTranslation('orders');

    async function move(): Promise<void> {
        if (chosen === null || pickup === null) {
            return;
        }
        setRefusal(null);
        const moved = await run({
            address: ORDER_ADDRESSES.move(order.id),
            body: {
                pickup: chosen,
                seenStart: momentOf(pickup.day, pickup.start).toISOString(),
                seenState: state,
            },
            cancelText: t('cancel.back'),
            confirmText: t('move.confirm'),
            onRefused: (problem, isUnanswered) => {
                setRefusal(refusalOf(problem, isUnanswered));
                refresh();
            },
            title: t('move.title', { number }),
        });
        if (moved.isDone) {
            takeAnswer(moved.answer);
            toast.success(t('answers.moved'));
            onClose();
        }
    }

    return (
        <Drawer onOpenChange={(open) => !open && onClose()} open>
            <Drawer.Content>
                <Drawer.Header>
                    <Drawer.Title>{t('move.title', { number })}</Drawer.Title>
                    <Drawer.Description>
                        {t('move.now', {
                            time:
                                pickup === null
                                    ? t('card.noTime')
                                    : pickupText(pickup),
                        })}
                    </Drawer.Description>
                </Drawer.Header>
                <Drawer.Body className="flex flex-col gap-y-4 overflow-y-auto">
                    <Refusal refusal={refusal} />
                    <Pickup
                        chosen={chosen}
                        day={day}
                        onChoose={setChosen}
                        onDay={(wanted) => {
                            setDay(wanted);
                            setChosen(null);
                        }}
                        orderId={order.id}
                    />
                    {chosen !== null && (
                        <Text size="small" weight="plus">
                            {t('move.new', {
                                time: pickupText(chosen),
                            })}
                        </Text>
                    )}
                    <Text size="small">{t('move.notTold')}</Text>
                </Drawer.Body>
                <Drawer.Footer>
                    <Drawer.Close asChild>
                        <Button variant="secondary">{t('refund.back')}</Button>
                    </Drawer.Close>
                    <Button
                        disabled={chosen === null}
                        isLoading={isRunning}
                        onClick={() => void move()}
                    >
                        {t('move.confirm')}
                    </Button>
                </Drawer.Footer>
            </Drawer.Content>
        </Drawer>
    );
}

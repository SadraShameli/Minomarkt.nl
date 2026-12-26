import {
    Button,
    Drawer,
    Input,
    Label,
    RadioGroup,
    Text,
    toast,
} from '@medusajs/ui';
import { pickupText } from '@minomarkt/emails/lib/dutch';
import { dayOf, momentOf } from '@minomarkt/shared/dates';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import type { PickupTime } from '@minomarkt/shared/shapes/pickup';
import { PickupTimeState } from '@minomarkt/shared/values/order';
import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DayAnswer } from '../../lib/orders/answers.ts';
import {
    ORDER_ADDRESSES,
    type OrderRefusal,
    refusalOf,
} from '../../lib/orders/api.ts';
import { ORDER_KEYS } from '../../lib/orders/query-keys.ts';
import { readOrders } from '../../lib/orders/read.ts';
import { useOrderAnswer } from '../../lib/orders/use-order-answer.ts';
import { useConfirmedAction } from '../access/use-confirmed-action.tsx';
import { Refusal } from './refund-modal/refusal.tsx';

interface MoveDrawerProps {
    readonly onClose: () => void;
    readonly order: Pick<OrderForStaff, 'id' | 'number' | 'pickup' | 'state'>;
}

function Times({
    onChoose,
    start,
    times,
}: {
    readonly onChoose: (start: string) => void;
    readonly start: string;
    readonly times: readonly PickupTime[];
}) {
    const id = useId();
    const { t } = useTranslation('orders');
    return (
        <RadioGroup
            aria-label={t('move.times')}
            onValueChange={onChoose}
            value={start}
        >
            {times.map(({ end, places, start: from, state }) => (
                <div className="flex items-center gap-x-3" key={from}>
                    <RadioGroup.Item id={`${id}-${from}`} value={from} />
                    <Label htmlFor={`${id}-${from}`} size="small">
                        {[
                            `${from}–${end}`,
                            state === PickupTimeState.Full || places === null
                                ? t('move.full')
                                : t('move.free', {
                                      free: places.maximum - places.taken,
                                      maximum: places.maximum,
                                  }),
                        ].join(' · ')}
                    </Label>
                </div>
            ))}
        </RadioGroup>
    );
}

export function MoveDrawer({ onClose, order }: MoveDrawerProps) {
    const id = useId();
    const { number, pickup, state } = order;
    const today = dayOf(new Date());
    const [day, setDay] = useState(
        pickup !== null && pickup.day > today ? pickup.day : today,
    );
    const [start, setStart] = useState('');
    const [refusal, setRefusal] = useState<OrderRefusal | null>(null);
    const { isRunning, run } = useConfirmedAction();
    const { refresh, takeAnswer } = useOrderAnswer();
    const { t } = useTranslation('orders');
    const { data, isError, isPending } = useQuery({
        enabled: day >= today,
        queryFn: () =>
            readOrders(
                `${ORDER_ADDRESSES.day(day)}?${new URLSearchParams({ order: order.id })}`,
                DayAnswer,
            ),
        queryKey: [...ORDER_KEYS.day(day), order.id],
    });
    const times = data?.day.times ?? [];
    const chosen = times.find((time) => time.start === start);

    async function move(): Promise<void> {
        if (chosen === undefined || pickup === null) {
            return;
        }
        setRefusal(null);
        const moved = await run({
            address: ORDER_ADDRESSES.move(order.id),
            body: {
                pickup: { day, end: chosen.end, start: chosen.start },
                seenStart: momentOf(pickup.day, pickup.start).toISOString(),
                seenState: state,
            },
            cancelText: t('cancel.back'),
            confirmText: t('move.confirm'),
            onRefused: (problem) => {
                setRefusal(refusalOf(problem));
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
                    <div className="flex flex-col gap-y-2">
                        <Label htmlFor={id} size="small" weight="plus">
                            {t('move.day')}
                        </Label>
                        <Input
                            id={id}
                            min={today}
                            onChange={({ target }) => {
                                setDay(target.value);
                                setStart('');
                            }}
                            type="date"
                            value={day}
                        />
                    </div>
                    {isPending && day >= today && (
                        <Text role="status" size="small">
                            {t('move.wait')}
                        </Text>
                    )}
                    {isError && (
                        <Text role="alert" size="small">
                            {t('faults.list')}
                        </Text>
                    )}
                    {data !== undefined && times.length === 0 && (
                        <Text size="small">
                            {t(data.day.closed ? 'move.closed' : 'empty.times')}
                        </Text>
                    )}
                    <Times onChoose={setStart} start={start} times={times} />
                    {chosen !== undefined && (
                        <Text size="small" weight="plus">
                            {t('move.new', {
                                time: pickupText({
                                    day,
                                    end: chosen.end,
                                    start: chosen.start,
                                }),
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
                        disabled={chosen === undefined}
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

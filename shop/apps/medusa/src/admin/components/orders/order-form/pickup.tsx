import { Input, Label, RadioGroup, Text } from '@medusajs/ui';
import { dayOf } from '@minomarkt/shared/dates';
import type { ChosenTime, PickupTime } from '@minomarkt/shared/shapes/pickup';
import { PickupTimeState } from '@minomarkt/shared/values/order';
import { useQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { DayAnswer } from '../../../lib/orders/answers.ts';
import { ORDER_ADDRESSES } from '../../../lib/orders/api.ts';
import { ORDER_KEYS } from '../../../lib/orders/query-keys.ts';
import { readOrders } from '../../../lib/orders/read.ts';

interface PickupProps {
    readonly chosen: ChosenTime | null;
    readonly day: string;
    readonly onChoose: (chosen: ChosenTime) => void;
    readonly onDay: (day: string) => void;
    readonly orderId?: string;
}

function Times({
    onChoose,
    start,
    times,
}: {
    readonly onChoose: (time: PickupTime) => void;
    readonly start: string;
    readonly times: readonly PickupTime[];
}) {
    const id = useId();
    const { t } = useTranslation('orders');
    return (
        <RadioGroup
            aria-label={t('move.times')}
            onValueChange={(wanted) => {
                const time = times.find((one) => one.start === wanted);
                if (time !== undefined) {
                    onChoose(time);
                }
            }}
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

export function Pickup({
    chosen,
    day,
    onChoose,
    onDay,
    orderId,
}: PickupProps) {
    const id = useId();
    const today = dayOf(new Date());
    const { t } = useTranslation('orders');
    const { data, isError, isPending } = useQuery({
        enabled: day >= today,
        queryFn: () =>
            readOrders(
                orderId === undefined
                    ? ORDER_ADDRESSES.day(day)
                    : `${ORDER_ADDRESSES.day(day)}?${new URLSearchParams({ order: orderId })}`,
                DayAnswer,
            ),
        queryKey: [...ORDER_KEYS.day(day), orderId ?? 'new'],
    });
    const times = data?.day.times ?? [];
    return (
        <>
            <div className="flex flex-col gap-y-2">
                <Label htmlFor={id} size="small" weight="plus">
                    {t('move.day')}
                </Label>
                <Input
                    id={id}
                    min={today}
                    onChange={({ target }) => onDay(target.value)}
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
            <Times
                onChoose={({ end, start }) => onChoose({ day, end, start })}
                start={chosen?.day === day ? chosen.start : ''}
                times={times}
            />
        </>
    );
}

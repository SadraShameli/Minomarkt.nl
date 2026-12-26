import {
    Button,
    Container,
    Heading,
    InlineTip,
    Skeleton,
    Text,
    toast,
} from '@medusajs/ui';
import { dayText } from '@minomarkt/emails/lib/dutch';
import { timeOf } from '@minomarkt/shared/dates';
import type { PickupDay, PickupTime } from '@minomarkt/shared/shapes/pickup';
import { PickupTimeState } from '@minomarkt/shared/values/order';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { LiveKind } from '../../../../lib/live-change.ts';
import { OwnerOnly } from '../../../components/access/owner-only.tsx';
import { useConfirmedAction } from '../../../components/access/use-confirmed-action.tsx';
import { useLive } from '../../../lib/live.ts';
import { DayAnswer, DaysAnswer } from '../../../lib/orders/answers.ts';
import { ORDER_ADDRESSES } from '../../../lib/orders/api.ts';
import { ORDER_KEYS } from '../../../lib/orders/query-keys.ts';
import { readOrders } from '../../../lib/orders/read.ts';
import { useOrderAnswer } from '../../../lib/orders/use-order-answer.ts';
import type { BoardTabProps } from '../board/board-frame.tsx';
import { AffectedOrders } from './affected-orders.tsx';
import { CloseDay } from './close-day.tsx';

const BETWEEN = ' · ';

type PlannedDay = DaysAnswer['planned'][number];

interface ShownDay extends Omit<PickupDay, 'times'> {
    readonly planned: PlannedDay | null;
    readonly times: readonly PickupTime[] | null;
}

function shownDays({ days, planned }: DaysAnswer): ShownDay[] {
    const offered = new Set(days.map(({ day }) => day));
    return [
        ...days.map((one) => ({
            ...one,
            planned: planned.find(({ day }) => day === one.day) ?? null,
        })),
        ...planned
            .filter(({ day }) => !offered.has(day))
            .map((one) => ({
                closed: one.closed,
                closes: one.closes,
                closing: one.closed
                    ? { person: one.person, reason: one.reason }
                    : null,
                day: one.day,
                opens: one.opens,
                planned: one,
                times: null,
            })),
    ];
}

function Times({ times }: { readonly times: readonly PickupTime[] }) {
    const { t } = useTranslation('orders');
    return times.length === 0 ? (
        <Text size="small">{t('days.noTimes')}</Text>
    ) : (
        <ul className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
            {times.map(({ end, places, start, state }) => (
                <li className="txt-small" key={start}>
                    {[
                        `${start}–${end}`,
                        state === PickupTimeState.Full || places === null
                            ? t('board.full')
                            : t('board.placesFree', {
                                  free: places.maximum - places.taken,
                                  maximum: places.maximum,
                              }),
                    ].join(BETWEEN)}
                </li>
            ))}
        </ul>
    );
}

function Reopen({ day }: Pick<ShownDay, 'day'>) {
    const { isRunning, run } = useConfirmedAction();
    const { refresh, refuse } = useOrderAnswer();
    const { t } = useTranslation('orders');

    async function reopen(): Promise<void> {
        const reopened = await run({
            address: ORDER_ADDRESSES.reopenDay(day),
            cancelText: t('cancel.back'),
            confirmText: t('days.reopenConfirm'),
            onRefused: refuse,
            title: t('days.reopenTitle', { day: dayText(day) }),
        });
        if (reopened.isDone) {
            const { day: after } = DayAnswer.parse(reopened.answer);
            refresh();
            toast.success(
                t(after.closed ? 'days.wasReopenedClosed' : 'days.wasReopened'),
            );
        }
    }

    return (
        <Button
            isLoading={isRunning}
            onClick={() => void reopen()}
            size="small"
            variant="secondary"
        >
            {t('days.reopen')}
        </Button>
    );
}

function DayCard({
    onClosing,
    onOpen,
    shown: { closed, closes, closing, day, opens, planned, times },
}: BoardTabProps & {
    readonly onClosing: (day: string) => void;
    readonly shown: ShownDay;
}) {
    const { t } = useTranslation('orders');
    const who = planned?.person
        ? [t('days.by', { person: planned.person.name })]
        : [];
    const why = planned?.reason ? [planned.reason] : [];
    return (
        <Container className="flex flex-col gap-y-4 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <Heading level="h2">{dayText(day)}</Heading>
                    <Text size="small">
                        {closed
                            ? t('days.closed')
                            : t('days.hours', { closes, opens })}
                    </Text>
                    {planned !== null && (
                        <Text size="small" weight="plus">
                            {[
                                ...(planned.closed
                                    ? []
                                    : [t('days.otherHours')]),
                                ...why,
                                ...who,
                            ].join(BETWEEN)}
                        </Text>
                    )}
                </div>
                <OwnerOnly>
                    {closing !== null && <Reopen day={day} />}
                    {!closed && (
                        <Button
                            onClick={() => onClosing(day)}
                            size="small"
                            variant="secondary"
                        >
                            {t('days.close')}
                        </Button>
                    )}
                </OwnerOnly>
            </div>
            {!closed && times !== null && <Times times={times} />}
            {closing !== null && <AffectedOrders day={day} onOpen={onOpen} />}
        </Container>
    );
}

function Rules({ settings }: Pick<DaysAnswer, 'settings'>) {
    const { t } = useTranslation('orders');
    const { daysAhead, leadMinutes, ordersPerSlot, slotMinutes } = settings;
    return (
        <Container className="flex flex-col gap-y-1 p-4">
            <Heading level="h2">{t('days.settings')}</Heading>
            <Text size="small">
                {t('days.settingsSlot', {
                    minutes: slotMinutes,
                    places: ordersPerSlot,
                })}
            </Text>
            <Text size="small">
                {t('days.settingsLead', { minutes: leadMinutes })}
            </Text>
            <Text size="small">
                {t('days.settingsAhead', { days: daysAhead })}
            </Text>
            <Text size="small">{t('days.settingsWhere')}</Text>
        </Container>
    );
}

export function Days({ onOpen }: BoardTabProps) {
    const [closingDay, setClosingDay] = useState<string | null>(null);
    const client = useQueryClient();
    const { t } = useTranslation('orders');
    useLive([LiveKind.Order, LiveKind.Settings], [ORDER_KEYS.days]);
    const { data, dataUpdatedAt, isError, refetch } = useQuery({
        queryFn: () =>
            readOrders(
                ORDER_ADDRESSES.days,
                DaysAnswer,
                client.getQueryData(ORDER_KEYS.days) !== undefined,
            ),
        queryKey: ORDER_KEYS.days,
        refetchOnWindowFocus: false,
        retry: false,
    });
    return (
        <div className="flex flex-col gap-y-3">
            {isError && (
                <InlineTip
                    label={t('refund.warning')}
                    role="alert"
                    variant="warning"
                >
                    {data === undefined
                        ? t('faults.list')
                        : t('faults.offline', {
                              time: timeOf(new Date(dataUpdatedAt)),
                          })}
                    <Button
                        onClick={() => void refetch()}
                        size="small"
                        variant="transparent"
                    >
                        {t('faults.retry')}
                    </Button>
                </InlineTip>
            )}
            {data === undefined && !isError && (
                <div aria-label={t('days.wait')} role="status">
                    <Skeleton className="h-40 w-full" />
                </div>
            )}
            {data !== undefined && (
                <>
                    <OwnerOnly>
                        <Button
                            className="self-start"
                            onClick={() => setClosingDay('')}
                            size="small"
                            variant="secondary"
                        >
                            {t('days.closeOther')}
                        </Button>
                    </OwnerOnly>
                    {shownDays(data).map((shown) => (
                        <DayCard
                            key={shown.day}
                            onClosing={setClosingDay}
                            onOpen={onOpen}
                            shown={shown}
                        />
                    ))}
                    {data.planned.length === 0 && (
                        <Text size="small">{t('empty.closings')}</Text>
                    )}
                    <Rules settings={data.settings} />
                </>
            )}
            {closingDay !== null && (
                <CloseDay
                    day={closingDay}
                    onClose={() => setClosingDay(null)}
                    onOpen={onOpen}
                />
            )}
        </div>
    );
}

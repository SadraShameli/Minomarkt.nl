import { Button, Container, Heading, Input, Switch, Text } from '@medusajs/ui';
import { dayOf } from '@minomarkt/shared/dates';
import { dayText } from '@minomarkt/shared/format';
import { LONGEST_SHORT_REASON } from '@minomarkt/shared/values/lengths';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { readFromShop } from '~/admin/components/access/read-shop';
import {
    type ConfirmedAction,
    useConfirmedAction,
} from '~/admin/components/access/use-confirmed-action';
import { useLeaveQuestion } from '~/admin/components/access/use-leave-question';
import { NotRead } from '~/admin/components/not-read';
import { FieldFrame } from '~/admin/components/settings/field-frame';
import { hasFailed } from '~/admin/lib/fresh';
import { DaysAnswer } from '~/admin/lib/orders/answers';
import { ORDER_ADDRESSES } from '~/admin/lib/orders/api';
import { ORDER_KEYS } from '~/admin/lib/orders/use-order';

const TEXTS = 'fields.pickup.days';

type PlannedDay = DaysAnswer['planned'][number];

interface NewDay {
    readonly closed: boolean;
    readonly closes: string;
    readonly day: string;
    readonly opens: string;
    readonly reason: string;
}

const EMPTY: NewDay = {
    closed: true,
    closes: '',
    day: '',
    opens: '',
    reason: '',
};

export function hoursOf(
    day: Pick<PlannedDay, 'closes' | 'opens'> | undefined,
): { readonly closes: string; readonly opens: string } | null {
    const { closes = null, opens = null } = day ?? {};
    return closes === null || opens === null ? null : { closes, opens };
}

export function faultsOf(
    { closed, closes, day, opens }: NewDay,
    today: string,
): string[] {
    return [
        ...(day < today ? ['day'] : []),
        ...(closed || opens !== '' ? [] : ['opens']),
        ...(closed || opens < closes ? [] : ['closes']),
    ];
}

function DayRow({
    onAct,
    planned: { closed, closes, day, opens, person, reason },
}: {
    readonly onAct: (action: ConfirmedAction) => void;
    readonly planned: PlannedDay;
}) {
    const { t } = useTranslation('settings');
    const hasHours = opens !== null && closes !== null;
    return (
        <li className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
            <div>
                <Text size="small" weight="plus">
                    {dayText(day)}
                </Text>
                <Text size="small">
                    {closed
                        ? [t('notices.pickup.closed'), reason]
                              .filter(Boolean)
                              .join(': ')
                        : t('notices.pickup.hours', { closes, opens })}
                </Text>
                {closed && hasHours && (
                    <Text size="small">
                        {t('notices.pickup.keptHours', { closes, opens })}
                    </Text>
                )}
                {person !== null && (
                    <Text className="text-ui-fg-subtle" size="small">
                        {t('notices.pickup.who', { person: person.name })}
                    </Text>
                )}
            </div>
            <div className="flex gap-x-2">
                {closed && (
                    <Button
                        onClick={() =>
                            onAct({
                                address: ORDER_ADDRESSES.reopenDay(day),
                                title: t('notices.pickup.reopen'),
                            })
                        }
                        size="small"
                        type="button"
                        variant="secondary"
                    >
                        {t('notices.pickup.reopen')}
                    </Button>
                )}
                {hasHours && (
                    <Button
                        onClick={() =>
                            onAct({
                                address: ORDER_ADDRESSES.dayHours(day),
                                body: {
                                    hours: null,
                                    seen: hoursOf({ closes, opens }),
                                },
                                title: t('notices.pickup.ordinary'),
                            })
                        }
                        size="small"
                        type="button"
                        variant="transparent"
                    >
                        {t('notices.pickup.ordinary')}
                    </Button>
                )}
            </div>
        </li>
    );
}

export function PickupDays() {
    const [entry, setEntry] = useState(EMPTY);
    const [faults, setFaults] = useState<readonly string[]>([]);
    const { closes, day: newDay, opens, reason: why } = entry;
    useLeaveQuestion([closes, newDay, opens, why].some((text) => text !== ''));
    const { isRunning, run } = useConfirmedAction();
    const { t } = useTranslation('settings');
    const client = useQueryClient();
    const known = useQuery({
        queryFn: () => readFromShop(ORDER_ADDRESSES.days, DaysAnswer),
        queryKey: ORDER_KEYS.days,
    });
    const { data } = known;

    async function act(action: ConfirmedAction): Promise<boolean> {
        const { isDone } = await run(action);
        await client.invalidateQueries({ queryKey: ORDER_KEYS.all });
        return isDone;
    }

    async function save(): Promise<void> {
        const today = dayOf(new Date());
        const found = faultsOf(entry, today);
        setFaults(found);
        if (found.length > 0) {
            return;
        }
        const { closed, closes, day, opens, reason } = entry;
        const isSaved = await act({
            address: closed
                ? ORDER_ADDRESSES.closeDay(day)
                : ORDER_ADDRESSES.dayHours(day),
            body: closed
                ? { reason }
                : {
                      hours: { closes, opens },
                      seen: hoursOf(
                          data?.planned.find((one) => one.day === day),
                      ),
                  },
            title: t('notices.pickup.save'),
        });
        if (isSaved) {
            setEntry(EMPTY);
        }
    }

    const field = (
        name: 'closes' | 'day' | 'opens' | 'reason',
        type: 'date' | 'text' | 'time',
    ) => (
        <FieldFrame
            isEmpty={entry[name] === ''}
            isWrong={faults.includes(name)}
            textKey={`${TEXTS}.${name}`}
        >
            {(control) => (
                <Input
                    {...control}
                    maxLength={LONGEST_SHORT_REASON}
                    onChange={({ target }) =>
                        setEntry({ ...entry, [name]: target.value })
                    }
                    type={type}
                    value={entry[name]}
                />
            )}
        </FieldFrame>
    );

    return (
        <Container className="flex flex-col gap-y-6">
            <Heading level="h2">{t('blocks.pickup.days')}</Heading>
            <Text className="text-ui-fg-subtle" size="small">
                {t('notices.pickup.days')}
            </Text>
            {hasFailed(known) && <NotRead query={known} />}
            {data?.planned.length === 0 && (
                <Text>{t('notices.pickup.noDays')}</Text>
            )}
            <ul className="flex flex-col gap-y-3">
                {data?.planned.map((planned) => (
                    <DayRow
                        key={planned.day}
                        onAct={(action) => void act(action)}
                        planned={planned}
                    />
                ))}
            </ul>
            {field('day', 'date')}
            <FieldFrame
                isBeside
                isEmpty={false}
                isWrong={false}
                textKey={`${TEXTS}.closed`}
            >
                {(control) => (
                    <Switch
                        {...control}
                        checked={entry.closed}
                        onCheckedChange={(closed) =>
                            setEntry({ ...entry, closed })
                        }
                    />
                )}
            </FieldFrame>
            {entry.closed ? (
                field('reason', 'text')
            ) : (
                <div className="grid grid-cols-2 gap-3">
                    {field('opens', 'time')}
                    {field('closes', 'time')}
                </div>
            )}
            <Button
                className="self-start"
                isLoading={isRunning}
                onClick={() => void save()}
                type="button"
                variant="secondary"
            >
                {t('notices.pickup.save')}
            </Button>
        </Container>
    );
}

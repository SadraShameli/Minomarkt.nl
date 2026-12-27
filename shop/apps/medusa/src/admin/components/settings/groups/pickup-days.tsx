import {
    Button,
    Container,
    Heading,
    Input,
    Switch,
    Text,
} from '@medusajs/ui';
import { dayText } from '@minomarkt/emails/lib/dutch';
import { dayOf } from '@minomarkt/shared/dates';
import { LONGEST_SHORT_REASON } from '@minomarkt/shared/shapes/basics';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { askShop } from '~/admin/components/access/ask-shop';
import {
    type ConfirmedAction,
    useConfirmedAction,
} from '~/admin/components/access/use-confirmed-action';
import { FieldFrame } from '../field-frame.tsx';

const DAYS = '/admin/shop/pickup/days';
const TEXTS = 'fields.pickup.days';

const PlannedDay = z.object({
    closed: z.boolean(),
    closes: z.string().nullable(),
    day: z.string(),
    opens: z.string().nullable(),
    person: z.object({ name: z.string() }).nullable(),
    reason: z.string(),
});

type PlannedDay = z.infer<typeof PlannedDay>;

const PlannedDays = z.object({ planned: z.array(PlannedDay) });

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

async function readPlanned(): Promise<readonly PlannedDay[]> {
    const asked = await askShop(DAYS);
    if (!asked.isDone) {
        throw new Error('The days could not be read');
    }
    return PlannedDays.parse(asked.answer).planned;
}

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
                                address: `${DAYS}/${day}/reopen`,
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
                                address: `${DAYS}/${day}/hours`,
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
    const { isRunning, run } = useConfirmedAction();
    const { t } = useTranslation('settings');
    const { data, isError, refetch } = useQuery({
        queryFn: readPlanned,
        queryKey: ['shop', 'planned-days'],
    });

    async function act(action: ConfirmedAction): Promise<boolean> {
        const { isDone } = await run(action);
        await refetch();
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
            address: `${DAYS}/${day}/${closed ? 'close' : 'hours'}`,
            body: closed
                ? { reason }
                : {
                      hours: { closes, opens },
                      seen: hoursOf(data?.find((one) => one.day === day)),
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
            {isError && <Text>{t('notices.pickup.failed')}</Text>}
            {data?.length === 0 && <Text>{t('notices.pickup.noDays')}</Text>}
            <ul className="flex flex-col gap-y-3">
                {data?.map((planned) => (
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

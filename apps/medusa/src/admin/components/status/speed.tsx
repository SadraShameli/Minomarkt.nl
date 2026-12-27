import { zodResolver } from '@hookform/resolvers/zod';
import {
    Button,
    Container,
    Heading,
    Input,
    Select,
    Table,
    Text,
} from '@medusajs/ui';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    MeasuredWork,
    SpeedMeasurement,
} from '@minomarkt/shared/shapes/report';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useController, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { LIVE_QUERY } from '~/admin/lib/fresh';
import { momentText } from '~/admin/lib/moment-text';
import {
    ALL_MEASUREMENTS,
    MeasureBody,
} from '~/workflows/running/measure-input';

import { askShop } from '../access/ask-shop.ts';
import {
    type ConfirmedAction,
    useConfirmedAction,
} from '../access/use-confirmed-action.tsx';
import { OldContent } from '../old-content.tsx';
import { CALM_WHEN_WRONG, FieldFrame } from '../settings/field-frame.tsx';
import { LOOK_EVERY_MS } from './read-status.ts';

const SPEED = '/admin/shop/speed';
const SPEED_KEY = ['shop', 'speed'] as const;
const EVERYTHING = 'all';
const KILOBYTE = 1024;
const TEXTS = 'status.speed';

const typedNumber = z
    .string()
    .trim()
    .min(1)
    .transform((text) => Number(text.replace(',', '.')));

const SpeedEntry = z.object({
    kind: z
        .enum([EVERYTHING, ...Object.values(MeasuredWork)])
        .transform((kind) => (kind === EVERYTHING ? null : kind)),
    minutes: typedNumber.pipe(MeasureBody.shape.minutes),
    sharePercent: typedNumber.pipe(MeasureBody.shape.sharePercent),
    slowerThanMilliseconds: z
        .string()
        .trim()
        .transform((text) => (text === '' ? null : Number(text)))
        .pipe(MeasureBody.shape.slowerThanMilliseconds),
});

type Entry = z.input<typeof SpeedEntry>;

const USUAL: Entry = {
    kind: EVERYTHING,
    minutes: '15',
    sharePercent: '2',
    slowerThanMilliseconds: '',
};

const NUMBER_FIELDS = [
    'minutes',
    'sharePercent',
    'slowerThanMilliseconds',
] as const;

const Shown = z.object({
    all: z.array(SpeedMeasurement),
    isPossible: z.boolean(),
    running: SpeedMeasurement.nullable(),
});

async function readSpeed(): Promise<z.infer<typeof Shown>> {
    const asked = await askShop(SPEED, { isOwnRefresh: true });
    if (!asked.isDone) {
        throw new Error('The measurements could not be read');
    }
    return Shown.parse(asked.answer);
}

type Act = (action: ConfirmedAction) => Promise<void>;

interface PartProps {
    readonly isBusy: boolean;
    readonly onAct: Act;
}

function StartForm({ isBusy, onAct }: PartProps) {
    const { t } = useTranslation('settings');
    const { control, formState, handleSubmit, register } = useForm<
        Entry,
        unknown,
        MeasureBody
    >({ defaultValues: USUAL, resolver: zodResolver(SpeedEntry) });
    const { field: kind } = useController({ control, name: 'kind' });
    return (
        <form
            className="flex flex-col gap-y-4"
            noValidate
            onSubmit={(event) =>
                void handleSubmit((body) =>
                    onAct({
                        address: `${SPEED}/start`,
                        body,
                        title: t(`${TEXTS}.start`),
                    }),
                )(event)
            }
        >
            <div className="grid gap-4 md:grid-cols-2">
                <FieldFrame
                    isEmpty={false}
                    isWrong={false}
                    textKey={`${TEXTS}.fields.kind`}
                >
                    {(props) => (
                        <Select
                            onValueChange={kind.onChange}
                            value={kind.value}
                        >
                            <Select.Trigger {...props} ref={kind.ref}>
                                <Select.Value />
                            </Select.Trigger>
                            <Select.Content>
                                {[
                                    EVERYTHING,
                                    ...Object.values(MeasuredWork),
                                ].map((one) => (
                                    <Select.Item key={one} value={one}>
                                        {t(`${TEXTS}.kinds.${one}`)}
                                    </Select.Item>
                                ))}
                            </Select.Content>
                        </Select>
                    )}
                </FieldFrame>
                {NUMBER_FIELDS.map((name) => (
                    <FieldFrame
                        isEmpty={false}
                        isWrong={formState.errors[name] !== undefined}
                        key={name}
                        textKey={`${TEXTS}.fields.${name}`}
                    >
                        {(props) => (
                            <Input
                                {...props}
                                {...register(name)}
                                className={CALM_WHEN_WRONG}
                                inputMode={
                                    name === 'sharePercent'
                                        ? 'decimal'
                                        : 'numeric'
                                }
                            />
                        )}
                    </FieldFrame>
                ))}
            </div>
            <Button className="self-start" isLoading={isBusy} type="submit">
                {t(`${TEXTS}.start`)}
            </Button>
        </form>
    );
}

function Running({
    isBusy,
    measurement,
    onAct,
}: PartProps & { readonly measurement: SpeedMeasurement }) {
    const { t } = useTranslation('settings');
    const { endsAt, kind, sharePercent, slowerThanMilliseconds } = measurement;
    return (
        <div className="flex flex-col items-start gap-y-3">
            <Text role="status" size="small">
                {t(`${TEXTS}.running`, {
                    kind: t(`${TEXTS}.kinds.${kind ?? EVERYTHING}`),
                    share: sharePercent.toLocaleString('nl-NL'),
                    time: momentText(endsAt),
                })}
            </Text>
            {slowerThanMilliseconds !== null && (
                <Text size="small">
                    {t(`${TEXTS}.runningSlower`, {
                        milliseconds: slowerThanMilliseconds,
                    })}
                </Text>
            )}
            <Button
                isLoading={isBusy}
                onClick={() =>
                    void onAct({
                        address: `${SPEED}/stop`,
                        title: t(`${TEXTS}.stop`),
                    })
                }
                type="button"
                variant="secondary"
            >
                {t(`${TEXTS}.stop`)}
            </Button>
        </div>
    );
}

function MeasurementRow({
    isBusy,
    measurement: { bytes, files, name, startedAt },
    onAct,
}: PartProps & { readonly measurement: SpeedMeasurement }) {
    const { t } = useTranslation('settings');
    return (
        <Table.Row>
            <Table.Cell>{momentText(startedAt)}</Table.Cell>
            <Table.Cell>{files}</Table.Cell>
            <Table.Cell>
                {t(`${TEXTS}.size`, { size: Math.ceil(bytes / KILOBYTE) })}
            </Table.Cell>
            <Table.Cell>
                {files > 0 && (
                    <Button asChild size="small" variant="transparent">
                        <a download href={`${SPEED}/${name}/file`}>
                            {t(`${TEXTS}.download`)}
                        </a>
                    </Button>
                )}
            </Table.Cell>
            <Table.Cell>
                <Button
                    disabled={isBusy}
                    onClick={() =>
                        void onAct({
                            address: `${SPEED}/${name}`,
                            confirmText: t(`${TEXTS}.remove`),
                            method: 'DELETE',
                            title: t(`${TEXTS}.remove`),
                        })
                    }
                    size="small"
                    type="button"
                    variant="transparent"
                >
                    {t(`${TEXTS}.remove`)}
                </Button>
            </Table.Cell>
        </Table.Row>
    );
}

function MeasurementList({
    all,
    isBusy,
    onAct,
}: PartProps & { readonly all: readonly SpeedMeasurement[] }) {
    const { t } = useTranslation('settings');
    if (all.length === 0) {
        return <Text size="small">{t(`${TEXTS}.none`)}</Text>;
    }
    return (
        <div className="flex flex-col items-start gap-y-3">
            <div className="w-full overflow-x-auto">
                <Table>
                    <Table.Header>
                        <Table.Row>
                            {[
                                'name',
                                'files',
                                'size',
                                'download',
                                'remove',
                            ].map((column) => (
                                <Table.HeaderCell key={column}>
                                    {t(`${TEXTS}.columns.${column}`)}
                                </Table.HeaderCell>
                            ))}
                        </Table.Row>
                    </Table.Header>
                    <Table.Body>
                        {all.map((measurement) => (
                            <MeasurementRow
                                isBusy={isBusy}
                                key={measurement.name}
                                measurement={measurement}
                                onAct={onAct}
                            />
                        ))}
                    </Table.Body>
                </Table>
            </div>
            <Text className="text-ui-fg-subtle" size="small">
                {t(`${TEXTS}.limits`)}
            </Text>
            <Button
                disabled={isBusy}
                onClick={() =>
                    void onAct({
                        address: `${SPEED}/${ALL_MEASUREMENTS}`,
                        confirmText: t(`${TEXTS}.remove`),
                        method: 'DELETE',
                        title: t(`${TEXTS}.removeAll`),
                    })
                }
                size="small"
                type="button"
                variant="secondary"
            >
                {t(`${TEXTS}.removeAll`)}
            </Button>
        </div>
    );
}

export function Speed() {
    const { t } = useTranslation('settings');
    const client = useQueryClient();
    const [isFull, setIsFull] = useState(false);
    const { isRunning: isBusy, run } = useConfirmedAction();
    const query = useQuery({
        queryFn: readSpeed,
        queryKey: SPEED_KEY,
        refetchInterval: LOOK_EVERY_MS,
        ...LIVE_QUERY,
    });
    const { data, isError } = query;

    async function act(action: ConfirmedAction): Promise<void> {
        const done = await run(action);
        setIsFull(
            !done.isDone &&
                'problem' in done &&
                done.problem?.code === ProblemCode.NotPossibleNow,
        );
        await client.invalidateQueries({ queryKey: SPEED_KEY });
    }

    const part = { isBusy, onAct: act };
    return (
        <Container className="flex flex-col gap-y-4">
            <Heading level="h2">{t('status.blocks.speed')}</Heading>
            <Text size="small">{t(`${TEXTS}.explanation`)}</Text>
            <OldContent everyMs={LOOK_EVERY_MS} query={query} />
            {data === undefined && (
                <Text size="small">
                    {t(isError ? 'status.unread' : 'form.wait')}
                </Text>
            )}
            {data?.isPossible === false && (
                <Text size="small">{t(`${TEXTS}.unavailable`)}</Text>
            )}
            {data?.isPossible && (
                <>
                    {data.running === null ? (
                        <StartForm {...part} />
                    ) : (
                        <Running {...part} measurement={data.running} />
                    )}
                    {isFull && (
                        <Text role="alert" size="small" weight="plus">
                            {t(`${TEXTS}.full`)}
                        </Text>
                    )}
                    <MeasurementList {...part} all={data.all} />
                </>
            )}
        </Container>
    );
}

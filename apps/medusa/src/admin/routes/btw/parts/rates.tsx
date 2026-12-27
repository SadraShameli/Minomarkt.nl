import {
    Badge,
    Button,
    Container,
    Heading,
    Input,
    Label,
    Table,
    Text,
    toast,
} from '@medusajs/ui';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import { Day, VatRate } from '@minomarkt/shared/shapes/basics';
import { VatClass } from '@minomarkt/shared/values/order';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { askShop } from '~/admin/components/access/ask-shop';
import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { Choice } from '~/admin/components/reports/fields';
import { REPORTS_KEY } from '~/admin/components/reports/read-report';
import { shortDayText } from '~/workflows/reports/read/view';

const ADDRESS = '/admin/shop/tax/rates';
const RATES_KEY = [...REPORTS_KEY, 'rates'];
const RATE_PARTS = 100;

const StoredRates = z.object({
    rates: z.array(
        z.object({
            canChange: z.boolean(),
            rate: VatRate,
            validFrom: Day,
            vatClass: z.enum(VatClass),
        }),
    ),
});
type StoredRates = z.infer<typeof StoredRates>['rates'];

async function readRates(): Promise<StoredRates> {
    const asked = await askShop(ADDRESS);
    if (!asked.isDone) {
        throw new Error('The VAT rates could not be read');
    }
    return StoredRates.parse(asked.answer).rates;
}

function rateOf(percent: string): number | null {
    const words = percent.trim().replace(',', '.');
    const rate = Math.round(Number(words) * RATE_PARTS);
    return words === '' ? null : (VatRate.safeParse(rate).data ?? null);
}

function RatesTable({ rates }: { readonly rates: StoredRates }) {
    const { t } = useTranslation('reports');
    return (
        <div className="overflow-x-auto">
            <Table>
                <Table.Header>
                    <Table.Row>
                        <Table.HeaderCell>{t('rates.class')}</Table.HeaderCell>
                        <Table.HeaderCell>
                            {t('rates.percent')}
                        </Table.HeaderCell>
                        <Table.HeaderCell>{t('rates.from')}</Table.HeaderCell>
                        <Table.HeaderCell />
                    </Table.Row>
                </Table.Header>
                <Table.Body>
                    {rates.map(({ canChange, rate, validFrom, vatClass }) => (
                        <Table.Row key={`${vatClass}:${validFrom}`}>
                            <Table.Cell>
                                {t(`rates.classes.${vatClass}`)}
                            </Table.Cell>
                            <Table.Cell>
                                {`${String(rate / RATE_PARTS).replace('.', ',')}%`}
                            </Table.Cell>
                            <Table.Cell>{shortDayText(validFrom)}</Table.Cell>
                            <Table.Cell>
                                {canChange && (
                                    <Badge color="blue" size="2xsmall">
                                        {t('rates.planned')}
                                    </Badge>
                                )}
                            </Table.Cell>
                        </Table.Row>
                    ))}
                </Table.Body>
            </Table>
        </div>
    );
}

function ChangeRate({ onDone }: { readonly onDone: () => Promise<unknown> }) {
    const { t } = useTranslation('reports');
    const { isRunning, run } = useConfirmedAction();
    const [vatClass, setVatClass] = useState<string>(VatClass.Low);
    const [percent, setPercent] = useState('');
    const [validFrom, setValidFrom] = useState('');
    const ids = { day: useId(), percent: useId() };
    const tomorrow = addDays(dayOf(new Date()), 1);
    const rate = rateOf(percent);
    const isComplete =
        rate !== null &&
        Day.safeParse(validFrom).success &&
        validFrom >= tomorrow;

    async function change(event: SubmitEvent): Promise<void> {
        event.preventDefault();
        const { isDone } = await run({
            address: ADDRESS,
            body: { rate, validFrom, vatClass },
            title: t('rates.change'),
        });
        if (isDone) {
            setPercent('');
            setValidFrom('');
            toast.success(t('rates.done'));
            await onDone();
        }
    }

    return (
        <form
            className="flex flex-wrap items-end gap-3 px-6 py-4"
            onSubmit={(event) => void change(event)}
        >
            <Choice
                choices={Object.fromEntries(
                    Object.values(VatClass).map((one) => [
                        one,
                        t(`rates.classes.${one}`),
                    ]),
                )}
                label={t('rates.class')}
                onChange={setVatClass}
                value={vatClass}
            />
            <div className="flex w-32 flex-col gap-y-1">
                <Label htmlFor={ids.percent} size="small">
                    {t('rates.newPercent')}
                </Label>
                <Input
                    id={ids.percent}
                    inputMode="decimal"
                    onChange={({ target }) => setPercent(target.value)}
                    size="small"
                    value={percent}
                />
            </div>
            <div className="flex flex-col gap-y-1">
                <Label htmlFor={ids.day} size="small">
                    {t('rates.firstDay')}
                </Label>
                <Input
                    id={ids.day}
                    min={tomorrow}
                    onChange={({ target }) => setValidFrom(target.value)}
                    size="small"
                    type="date"
                    value={validFrom}
                />
            </div>
            <Button
                disabled={!isComplete}
                isLoading={isRunning}
                size="small"
                type="submit"
                variant="secondary"
            >
                {t('rates.change')}
            </Button>
        </form>
    );
}

export function Rates() {
    const { t } = useTranslation('reports');
    const client = useQueryClient();
    const { data, isError, isPending, refetch } = useQuery({
        queryFn: readRates,
        queryKey: RATES_KEY,
    });
    return (
        <Container className="divide-y p-0">
            <div className="px-6 py-4">
                <Heading level="h2">{t('rates.title')}</Heading>
                <Text className="text-ui-fg-subtle" size="small">
                    {t('rates.hint')}
                </Text>
            </div>
            {isPending && (
                <Text className="px-6 py-4" role="status" size="small">
                    {t('loading')}
                </Text>
            )}
            {isError && (
                <div className="flex items-center gap-x-4 px-6 py-4">
                    <Text size="small">{t('faults.failed')}</Text>
                    <Button
                        onClick={() => void refetch()}
                        size="small"
                        variant="secondary"
                    >
                        {t('retry')}
                    </Button>
                </div>
            )}
            {data && <RatesTable rates={data} />}
            {data && (
                <ChangeRate
                    onDone={() =>
                        client.invalidateQueries({ queryKey: RATES_KEY })
                    }
                />
            )}
        </Container>
    );
}

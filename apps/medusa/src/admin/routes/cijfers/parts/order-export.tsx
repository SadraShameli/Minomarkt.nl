import { Button, Container, Heading, Text } from '@medusajs/ui';
import { ORDER_STATE_NAMES } from '@minomarkt/emails/lib/names';
import { OrderState } from '@minomarkt/shared/values/order';
import { ReportFileType } from '@minomarkt/shared/values/staff-actions';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Ticks } from '~/admin/components/fields';
import { Choice, FilterField } from '~/admin/components/filters';
import { useFile } from '~/admin/components/reports/downloads';
import { OwnPeriod } from '~/workflows/reports/read/period';
import { ReportDate } from '~/workflows/reports/read/standard/choices';

const RECEIVED_STATES = [
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
    OrderState.PickedUp,
    OrderState.NotPickedUp,
    OrderState.CancelRequested,
    OrderState.Cancelled,
] as const;

export function OrderExport() {
    const { t } = useTranslation('reports');
    const { isBusy, make } = useFile();
    const [date, setDate] = useState<string>(ReportDate.OrderDay);
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [states, setStates] = useState<readonly OrderState[]>([]);
    const isComplete = OwnPeriod.safeParse({ from, to }).success;
    return (
        <Container className="flex flex-col gap-y-4">
            <Heading level="h2">{t('files.orders')}</Heading>
            <Text className="text-ui-fg-subtle" size="small">
                {t('files.ordersHint')}
            </Text>
            <div className="flex flex-wrap items-end gap-3">
                <FilterField
                    label={t('fields.from')}
                    onChange={setFrom}
                    value={from}
                />
                <FilterField
                    label={t('fields.to')}
                    onChange={setTo}
                    value={to}
                />
                <Choice
                    choices={Object.values(ReportDate).map((one) => [
                        one,
                        t(`standard.dates.${one}`),
                    ])}
                    label={t('fields.date')}
                    onChange={setDate}
                    value={date}
                />
            </div>
            <fieldset className="flex flex-wrap gap-x-4 gap-y-2">
                <Text asChild size="small" weight="plus">
                    <legend>{t('fields.states')}</legend>
                </Text>
                <Ticks
                    choices={RECEIVED_STATES}
                    chosen={states}
                    labelOf={(state) => ORDER_STATE_NAMES[state]}
                    onChange={setStates}
                />
            </fieldset>
            <div>
                <Button
                    disabled={!isComplete}
                    isLoading={isBusy}
                    onClick={() =>
                        void make('/admin/shop/figures/file', {
                            date,
                            from,
                            report: 'orders',
                            states: states.join(','),
                            to,
                            type: ReportFileType.Csv,
                        })
                    }
                    size="small"
                >
                    {t('files.orders')}
                </Button>
            </div>
        </Container>
    );
}

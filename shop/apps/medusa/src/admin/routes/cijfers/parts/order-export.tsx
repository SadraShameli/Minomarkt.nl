import { Button, Checkbox, Container, Heading, Label, Text } from '@medusajs/ui';
import { ORDER_STATE_NAMES } from '@minomarkt/emails/lib/names';
import { OrderState } from '@minomarkt/shared/values/order';
import { ReportFileType } from '@minomarkt/shared/values/staff-actions';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { OwnPeriod } from '../../../../workflows/reports/read/period.ts';
import { ReportDate } from '../../../../workflows/reports/read/report-date.ts';
import { useFile } from '../../../components/reports/downloads.tsx';
import { Choice, DayField } from '../../../components/reports/fields.tsx';

const RECEIVED_STATES = [
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
    OrderState.PickedUp,
    OrderState.NotPickedUp,
    OrderState.CancelRequested,
    OrderState.Cancelled,
] as const;

interface StateBoxProps {
    readonly isChosen: boolean;
    readonly onChoose: (isChosen: boolean) => void;
    readonly state: (typeof RECEIVED_STATES)[number];
}

function StateBox({ isChosen, onChoose, state }: StateBoxProps) {
    const id = useId();
    return (
        <div className="flex items-center gap-x-2">
            <Checkbox
                checked={isChosen}
                id={id}
                onCheckedChange={(next) => onChoose(next === true)}
            />
            <Label htmlFor={id} size="small">
                {ORDER_STATE_NAMES[state]}
            </Label>
        </div>
    );
}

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
                <DayField
                    label={t('fields.from')}
                    onChange={setFrom}
                    value={from}
                />
                <DayField label={t('fields.to')} onChange={setTo} value={to} />
                <Choice
                    choices={Object.fromEntries(
                        Object.values(ReportDate).map((one) => [
                            one,
                            t(`standard.dates.${one}`),
                        ]),
                    )}
                    label={t('fields.date')}
                    onChange={setDate}
                    value={date}
                />
            </div>
            <fieldset className="flex flex-wrap gap-x-4 gap-y-2">
                <Text asChild size="small" weight="plus">
                    <legend>{t('fields.states')}</legend>
                </Text>
                {RECEIVED_STATES.map((state) => (
                    <StateBox
                        isChosen={states.includes(state)}
                        key={state}
                        onChoose={(isChosen) =>
                            setStates(
                                isChosen
                                    ? [...states, state]
                                    : states.filter((one) => one !== state),
                            )
                        }
                        state={state}
                    />
                ))}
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

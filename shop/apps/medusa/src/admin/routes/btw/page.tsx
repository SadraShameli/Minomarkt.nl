import { defineRouteConfig } from '@medusajs/admin-sdk';
import { ReceiptPercent } from '@medusajs/icons';
import { Container, Heading, Text } from '@medusajs/ui';
import { dayOf } from '@minomarkt/shared/dates';
import { Day } from '@minomarkt/shared/shapes/basics';
import { useTranslation } from 'react-i18next';

import { OwnerOnly } from '../../components/access/owner-only.tsx';
import { StoredFile } from '../../components/reports/downloads.tsx';
import { Choice, DayField } from '../../components/reports/fields.tsx';
import {
    ownPeriodOf,
    OwnPeriodFields,
} from '../../components/reports/own-period.tsx';
import { useQuestion } from '../../components/reports/use-question.ts';
import { Mollie } from './parts/mollie.tsx';
import { Rates } from './parts/rates.tsx';
import { TaxReport } from './parts/report.tsx';
import { TaxPeriod, taxPeriodOf } from './parts/tax-period.ts';

function Tax() {
    const { t } = useTranslation('reports');
    const question = useQuestion();
    const { change, valueOf } = question;
    const kinds = Object.values(TaxPeriod);
    const kind =
        kinds.find((one) => one === valueOf('kind')) ?? TaxPeriod.Quarter;
    const day =
        Day.safeParse(valueOf('day')).data ?? dayOf(new Date());
    const period =
        kind === TaxPeriod.Own ? ownPeriodOf(question) : taxPeriodOf(kind, day);
    return (
        <div className="flex flex-col gap-y-3">
            <Container className="flex flex-col gap-y-4">
                <Heading>{t('tax.title')}</Heading>
                <div className="flex flex-wrap items-end gap-3">
                    <Choice
                        choices={Object.fromEntries(
                            kinds.map((one) => [one, t(`tax.periods.${one}`)]),
                        )}
                        label={t('fields.period')}
                        onChange={(next) => change({ kind: next })}
                        value={kind}
                    />
                    {kind === TaxPeriod.Own ? (
                        <OwnPeriodFields question={question} />
                    ) : (
                        <DayField
                            label={t('tax.dayIn')}
                            onChange={(next) => change({ day: next })}
                            value={day}
                        />
                    )}
                </div>
                <StoredFile />
            </Container>
            <TaxReport period={period} />
            <Mollie period={period} />
            <Rates />
        </div>
    );
}

export default function TaxPage() {
    const { t } = useTranslation('reports');
    return (
        <OwnerOnly
            instead={
                <Container>
                    <Text>{t('faults.notAllowed')}</Text>
                </Container>
            }
        >
            <Tax />
        </OwnerOnly>
    );
}

export const config = defineRouteConfig({
    icon: ReceiptPercent,
    label: 'tax.title',
    translationNs: 'reports',
});

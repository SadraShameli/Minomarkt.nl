import { useTranslation } from 'react-i18next';

import { PeriodChoice } from '../../../../workflows/reports/read/period.ts';
import { Downloads } from '../../../components/reports/downloads.tsx';
import { Choice } from '../../../components/reports/fields.tsx';
import {
    ownPeriodOf,
    OwnPeriodFields,
} from '../../../components/reports/own-period.tsx';
import { Report } from '../../../components/reports/report.tsx';
import { useQuestion } from '../../../components/reports/use-question.ts';
import { OrderExport } from './order-export.tsx';

const CHOICES = [
    PeriodChoice.Days7,
    PeriodChoice.Days30,
    PeriodChoice.Total,
    PeriodChoice.Own,
] as const;

export function ChosenPeriod() {
    const { t } = useTranslation('reports');
    const question = useQuestion();
    const choice =
        CHOICES.find((one) => one === question.valueOf('choice')) ??
        PeriodChoice.Days7;
    const own = ownPeriodOf(question);
    const isComplete = choice !== PeriodChoice.Own || own !== null;
    const query =
        choice === PeriodChoice.Own ? { choice, ...own } : { choice };
    return (
        <>
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-wrap items-end gap-3">
                    <Choice
                        choices={Object.fromEntries(
                            CHOICES.map((one) => [one, t(`periods.${one}`)]),
                        )}
                        label={t('fields.period')}
                        onChange={(next) => question.change({ choice: next })}
                        value={choice}
                    />
                    {choice === PeriodChoice.Own && (
                        <OwnPeriodFields question={question} />
                    )}
                </div>
                <Downloads isDisabled={!isComplete} query={query} />
            </div>
            <Report
                address="/admin/shop/figures"
                isEnabled={isComplete}
                query={query}
            />
            <OrderExport />
        </>
    );
}

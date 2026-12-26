import { useTranslation } from 'react-i18next';

import { OwnPeriod } from '../../../workflows/reports/read/period.ts';
import { DayField } from './fields.tsx';
import type { Question } from './use-question.ts';

export function OwnPeriodFields({
    question: { change, valueOf },
}: {
    readonly question: Question;
}) {
    const { t } = useTranslation('reports');
    return (
        <>
            <DayField
                label={t('fields.from')}
                onChange={(from) => change({ from })}
                value={valueOf('from')}
            />
            <DayField
                label={t('fields.to')}
                onChange={(to) => change({ to })}
                value={valueOf('to')}
            />
        </>
    );
}

export function ownPeriodOf({ valueOf }: Question) {
    return (
        OwnPeriod.safeParse({ from: valueOf('from'), to: valueOf('to') })
            .data ?? null
    );
}

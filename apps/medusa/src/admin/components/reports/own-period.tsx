import { useTranslation } from 'react-i18next';

import { FilterField } from '~/admin/components/filters';
import { OwnPeriod } from '~/workflows/reports/read/period';

import type { Question } from './use-question';

export function OwnPeriodFields({
    question: { change, valueOf },
}: {
    readonly question: Question;
}) {
    const { t } = useTranslation('reports');
    return (
        <>
            <FilterField
                label={t('fields.from')}
                onChange={(from) => change({ from })}
                value={valueOf('from')}
            />
            <FilterField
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

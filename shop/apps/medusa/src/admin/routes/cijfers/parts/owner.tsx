import { useTranslation } from 'react-i18next';

import { ClosedKind } from '~/workflows/reports/read/period';
import { Downloads } from '~/admin/components/reports/downloads';
import { Choice } from '~/admin/components/reports/fields';
import { Report } from '~/admin/components/reports/report';
import { useQuestion } from '~/admin/components/reports/use-question';

export function OwnerFigures() {
    const { t } = useTranslation('reports');
    const { change, valueOf } = useQuestion();
    const kinds = Object.values(ClosedKind);
    const kind =
        kinds.find((one) => one === valueOf('kind')) ?? ClosedKind.Day;
    return (
        <>
            <div className="flex flex-wrap items-end justify-between gap-3">
                <Choice
                    choices={Object.fromEntries(
                        kinds.map((one) => [one, t(`closed.${one}`)]),
                    )}
                    label={t('fields.period')}
                    onChange={(next) => change({ kind: next })}
                    value={kind}
                />
                <Downloads query={{ kind, report: 'owner' }} />
            </div>
            <Report address="/admin/shop/figures/owner" query={{ kind }} />
        </>
    );
}

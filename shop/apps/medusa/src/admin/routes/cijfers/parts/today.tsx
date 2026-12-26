import { useTranslation } from 'react-i18next';

import { LiveKind } from '../../../../lib/live-change.ts';
import { Downloads } from '../../../components/reports/downloads.tsx';
import { Choice } from '../../../components/reports/fields.tsx';
import { REPORTS_KEY } from '../../../components/reports/read-report.ts';
import { Report } from '../../../components/reports/report.tsx';
import { useQuestion } from '../../../components/reports/use-question.ts';
import { useLive } from '../../../lib/live.ts';

const FIGURES = 'figures';
const REPORTS = [FIGURES, 'morning', 'evening'] as const;

export function Today() {
    const { t } = useTranslation('reports');
    const { change, valueOf } = useQuestion();
    useLive([LiveKind.Order, LiveKind.Refund], [REPORTS_KEY]);
    const report =
        REPORTS.find((one) => one === valueOf('report')) ?? FIGURES;
    return (
        <>
            <div className="flex flex-wrap items-end justify-between gap-3">
                <Choice
                    choices={Object.fromEntries(
                        REPORTS.map((one) => [one, t(`today.${one}`)]),
                    )}
                    label={t('fields.report')}
                    onChange={(next) => change({ report: next })}
                    value={report}
                />
                <Downloads query={{ report }} />
            </div>
            <Report address="/admin/shop/figures" query={{ report }} />
        </>
    );
}

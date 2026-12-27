import { useTranslation } from 'react-i18next';

import { LiveKind } from '~/lib/live-change';
import { Downloads } from '~/admin/components/reports/downloads';
import { Choice } from '~/admin/components/reports/fields';
import { REPORTS_KEY } from '~/admin/components/reports/read-report';
import { Report } from '~/admin/components/reports/report';
import { useQuestion } from '~/admin/components/reports/use-question';
import { LIVE_MS } from '~/admin/lib/fresh';
import { useLive } from '~/admin/lib/live';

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
            <Report
                address="/admin/shop/figures"
                everyMs={LIVE_MS}
                query={{ report }}
            />
        </>
    );
}

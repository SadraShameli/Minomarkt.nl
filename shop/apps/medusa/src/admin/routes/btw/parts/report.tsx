import { Button } from '@medusajs/ui';
import { ReportFileType } from '@minomarkt/shared/values/staff-actions';
import { useTranslation } from 'react-i18next';

import type { Period } from '../../../../workflows/reports/read/period.ts';
import {
    Downloads,
    useFile,
} from '../../../components/reports/downloads.tsx';
import { Block, Report } from '../../../components/reports/report.tsx';
import { Check, withoutCheck } from './check.tsx';

const TAX_FILE = '/admin/shop/tax/file';

export function TaxReport({ period }: { readonly period: Period | null }) {
    const { t } = useTranslation('reports');
    const { isBusy, make } = useFile();
    const query = { ...period };
    return (
        <>
            <div className="flex flex-wrap items-center gap-2">
                <Downloads
                    address={TAX_FILE}
                    isDisabled={period === null}
                    query={query}
                />
                <Button
                    disabled={period === null}
                    isLoading={isBusy}
                    onClick={() =>
                        void make(TAX_FILE, {
                            ...query,
                            report: 'tax-lines',
                            type: ReportFileType.Csv,
                        })
                    }
                    size="small"
                    variant="secondary"
                >
                    {t('tax.lines')}
                </Button>
            </div>
            <Report
                address="/admin/shop/tax"
                isEnabled={period !== null}
                query={query}
            >
                {(view) => (
                    <>
                        <Check view={view} />
                        {withoutCheck(view).map((block, place) => (
                            <Block block={block} key={place} />
                        ))}
                    </>
                )}
            </Report>
        </>
    );
}

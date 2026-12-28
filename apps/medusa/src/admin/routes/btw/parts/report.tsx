import { Alert, Button } from '@medusajs/ui';
import type { ReportBlock, ReportView } from '@minomarkt/shared/shapes/report';
import { ReportFileType } from '@minomarkt/shared/values/staff-actions';
import { useTranslation } from 'react-i18next';

import { Downloads, useFile } from '~/admin/components/reports/downloads';
import { Block, Report } from '~/admin/components/reports/report';
import type { Period } from '~/workflows/reports/read/period';

const TAX_FILE = '/admin/shop/tax/file';

const DIFFERENCES = 'Verschillen';
const CHECK = 'Controle';

function isCheck({ title }: ReportBlock): boolean {
    return title === CHECK || title === DIFFERENCES;
}

function Check({ view }: { readonly view: ReportView }) {
    const { t } = useTranslation('reports');
    const differences = view.blocks.find(({ title }) => title === DIFFERENCES);
    if (differences !== undefined) {
        return (
            <>
                <Alert variant="warning">{t('tax.differ')}</Alert>
                <Block block={differences} />
            </>
        );
    }
    return view.blocks
        .filter(isCheck)
        .map((block) => <Block block={block} key={block.title} />);
}

function withoutCheck({ blocks }: ReportView): ReportBlock[] {
    return blocks.filter((block) => !isCheck(block));
}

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

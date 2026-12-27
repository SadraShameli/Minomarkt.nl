import { Alert, Button, Container, Heading, Text } from '@medusajs/ui';
import { valueText } from '@minomarkt/emails/lib/report-value';
import {
    type ReportBlock,
    ReportBlockKind,
    type ReportView,
} from '@minomarkt/shared/shapes/report';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { momentText } from '~/admin/lib/moment-text';

import { OldContent } from '../old-content.tsx';
import { Chart } from './chart.tsx';
import {
    type AskedPart,
    faultOf,
    ReportFault,
    useReport,
} from './read-report.ts';
import { ReportTable, type Sorting } from './report-table.tsx';

interface TableChoices {
    readonly hidden?: ReadonlySet<string>;
    readonly sorting?: Sorting;
}

type Figures = Extract<
    ReportBlock,
    { kind: typeof ReportBlockKind.Figures }
>['figures'];

function FigureList({ figures }: { readonly figures: Figures }) {
    return (
        <dl className="grid grid-cols-1 gap-4 px-6 py-4 sm:grid-cols-2 lg:grid-cols-4">
            {figures.map(({ earlier, label, value }) => (
                <div key={label}>
                    <Text asChild className="text-ui-fg-subtle" size="small">
                        <dt>{label}</dt>
                    </Text>
                    <Text asChild size="large" weight="plus">
                        <dd>{valueText(value)}</dd>
                    </Text>
                    {earlier.map((before) => (
                        <Text
                            asChild
                            className="text-ui-fg-muted"
                            key={before.label}
                            size="xsmall"
                        >
                            <dd>{`${before.label}: ${valueText(before.value)}`}</dd>
                        </Text>
                    ))}
                </div>
            ))}
        </dl>
    );
}

export function Block({
    block,
    ...choices
}: TableChoices & { readonly block: ReportBlock }) {
    const content = ((): ReactNode => {
        switch (block.kind) {
            case ReportBlockKind.Figures: {
                return <FigureList figures={block.figures} />;
            }
            case ReportBlockKind.Table: {
                return <ReportTable block={block} {...choices} />;
            }
            case ReportBlockKind.Bars: {
                return <Chart block={block} />;
            }
            case ReportBlockKind.Text: {
                return (
                    <Text className="px-6 py-4" size="small">
                        {block.text}
                    </Text>
                );
            }
        }
    })();
    return (
        <Container className="divide-y p-0">
            <Heading className="px-6 py-4" level="h2">
                {block.title}
            </Heading>
            {content}
        </Container>
    );
}

function ReportHead({ view }: { readonly view: ReportView }) {
    const { t } = useTranslation('reports');
    return (
        <Container className="flex flex-col gap-y-1">
            <Heading level="h2">{view.title}</Heading>
            <Text size="small" weight="plus">
                {view.dateName}
            </Text>
            <Text className="text-ui-fg-subtle" size="small">
                {view.contents}
            </Text>
            <Text className="text-ui-fg-muted" size="xsmall">
                {t('madeAt', { moment: momentText(view.madeAt) })}
            </Text>
        </Container>
    );
}

interface ReportProps extends AskedPart {
    readonly children?: (view: ReportView) => ReactNode;
    readonly everyMs?: number | null;
    readonly mainTable?: TableChoices;
}

export function Report({
    children,
    everyMs = null,
    mainTable,
    ...asked
}: ReportProps) {
    const { t } = useTranslation('reports');
    const report = useReport(asked);
    const { data, error, isPending, refetch } = report;
    if (asked.isEnabled === false) {
        return <Text size="small">{t('choosePeriod')}</Text>;
    }
    if (isPending) {
        return (
            <Text role="status" size="small">
                {t('loading')}
            </Text>
        );
    }
    if (data === undefined) {
        const fault = error === null ? ReportFault.Failed : faultOf(error);
        return (
            <Alert variant="warning">
                {t(`faults.${fault}`)}
                {fault === ReportFault.Failed && (
                    <Button
                        className="ml-4"
                        onClick={() => void refetch()}
                        size="small"
                        variant="secondary"
                    >
                        {t('retry')}
                    </Button>
                )}
            </Alert>
        );
    }
    const main = data.blocks.findIndex(
        ({ kind }) => kind === ReportBlockKind.Table,
    );
    return (
        <div className="flex flex-col gap-y-3">
            <OldContent everyMs={everyMs} query={report} />
            <ReportHead view={data} />
            {children
                ? children(data)
                : data.blocks.map((block, place) => (
                      <Block
                          block={block}
                          key={place}
                          {...(place === main ? mainTable : {})}
                      />
                  ))}
        </div>
    );
}

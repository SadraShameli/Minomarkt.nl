import {
    Button,
    Code,
    Container,
    Heading,
    Label,
    Select,
    Text,
} from '@medusajs/ui';
import { PaperLayout } from '@minomarkt/shared/values/order';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { PrintJobView } from '../../../workflows/printing/read/board-shape.ts';
import { momentText } from '../../lib/moment-text.ts';
import { FileKind, PRINT_ADDRESSES } from '../../lib/printing/api.ts';

const PAPERS = Object.values(PaperLayout);

export function PaperSelect({
    id,
    onChoose,
    value,
}: {
    readonly id: string;
    readonly onChoose: (paper: PaperLayout) => void;
    readonly value: PaperLayout;
}) {
    const { t } = useTranslation('printing');
    return (
        <Select
            onValueChange={(chosen) => {
                const paper = PAPERS.find((one) => one === chosen);
                if (paper) {
                    onChoose(paper);
                }
            }}
            value={value}
        >
            <Select.Trigger id={id}>
                <Select.Value />
            </Select.Trigger>
            <Select.Content>
                {PAPERS.map((paper) => (
                    <Select.Item key={paper} value={paper}>
                        {t(`papers.${paper}`)}
                    </Select.Item>
                ))}
            </Select.Content>
        </Select>
    );
}

function Steps({ job }: { readonly job: PrintJobView }) {
    const { t } = useTranslation('printing');
    return (
        <>
            <Heading level="h3">{t('preview.jobHistory')}</Heading>
            <ol className="flex flex-col gap-y-2">
                {job.steps.map(({ at, message, person }, place) => (
                    <li key={`${at}:${place}`}>
                        <Text size="xsmall">
                            <time dateTime={at}>{momentText(at)}</time>
                            {person && ` · ${person.name}`}
                        </Text>
                        <Text size="small">{message}</Text>
                    </li>
                ))}
            </ol>
        </>
    );
}

function JobPreview({ job }: { readonly job: PrintJobView }) {
    const { t } = useTranslation('printing');
    const paperId = useId();
    const [chosen, setChosen] = useState<PaperLayout | null>(null);
    const paper = chosen ?? job.paper;
    const title = `${t('preview.title')} #${job.order?.number ?? ''}`;
    return (
        <>
            <Heading level="h2">{title}</Heading>
            <div className="flex flex-col gap-y-2">
                <Label htmlFor={paperId}>{t('preview.format')}</Label>
                <PaperSelect id={paperId} onChoose={setChosen} value={paper} />
                <Text size="small">{t('preview.formatHelp')}</Text>
            </div>
            {job.order ? (
                <>
                    <iframe
                        className="h-[640px] w-full rounded-md border bg-ui-bg-base"
                        key={`${job.id}:${paper}:${job.changedAt}`}
                        sandbox=""
                        src={PRINT_ADDRESSES.receipt(job.orderId, {
                            kind: FileKind.Html,
                            paper,
                        })}
                        title={title}
                    />
                    <Button asChild size="small" variant="secondary">
                        <a
                            href={PRINT_ADDRESSES.receipt(job.orderId, {
                                kind: FileKind.Html,
                                paper,
                                prints: true,
                            })}
                            rel="noopener noreferrer"
                            target="_blank"
                        >
                            {t('preview.browserPrint')}
                        </a>
                    </Button>
                    <Text size="small">{t('preview.browserNotice')}</Text>
                </>
            ) : (
                <Text size="small">{t('board.unreadable')}</Text>
            )}
            <Text size="small">
                {t('preview.jobId')}: <Code>{job.id}</Code>
            </Text>
            {job.printerNumber !== '' && (
                <Text size="small">
                    {t('preview.printerNumber')}:{' '}
                    <Code>{job.printerNumber}</Code>
                </Text>
            )}
            <Steps job={job} />
        </>
    );
}

export function ReceiptPreview({
    job,
    onBack,
}: {
    readonly job: PrintJobView | null;
    readonly onBack: () => void;
}) {
    const { t } = useTranslation('printing');
    return (
        <Container
            aria-label={t('preview.title')}
            className="flex flex-col items-stretch gap-y-4"
            role="region"
        >
            <Button
                className="self-start lg:hidden"
                onClick={onBack}
                size="small"
                variant="secondary"
            >
                {t('board.back')}
            </Button>
            {job ? (
                <JobPreview job={job} key={job.id} />
            ) : (
                <Text size="small">{t('preview.selectOrder')}</Text>
            )}
            <Text size="small">{t('preview.submissionNotice')}</Text>
        </Container>
    );
}

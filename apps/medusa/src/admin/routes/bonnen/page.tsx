import { defineRouteConfig } from '@medusajs/admin-sdk';
import { DocumentText } from '@medusajs/icons';
import { Alert, Button, Container, Heading, Tabs, Text } from '@medusajs/ui';
import { momentText } from '@minomarkt/shared/format';
import { PrintingSettings } from '@minomarkt/shared/settings/printing';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { OwnerOnly } from '~/admin/components/access/owner-only';
import { useAskAgain } from '~/admin/lib/fresh';
import { FileKind, PRINT_ADDRESSES } from '~/admin/lib/printing/api';
import { JobFilter, showJobs } from '~/admin/lib/printing/show-jobs';
import { usePrintBoard } from '~/admin/lib/printing/use-print-board';

import { JobList } from './job-list';
import { PrintSettings } from './print-settings';
import { ReceiptPreview } from './receipt-preview';
import { SoundSwitch } from './sound-switch';
import { Stations } from './stations';

const FINISHED_SHOWN = 100;

export default function PrintingPage() {
    const { t } = useTranslation('printing');
    const { board, isFetching, isOld, isSessionOver, now, readAt, refetch } =
        usePrintBoard();
    const { askAgain, isAsking } = useAskAgain(refetch);
    const [filter, setFilter] = useState<JobFilter>(JobFilter.Queue);
    const [words, setWords] = useState('');
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const all = board?.jobs ?? [];
    const jobs = showJobs(all, filter, words);
    const selected = all.find(({ id }) => id === selectedId) ?? jobs[0] ?? null;
    const settings = board?.settings ?? PrintingSettings.parse({});

    return (
        <div className="flex flex-col gap-y-3">
            <Container className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <Heading>{t('board.title')}</Heading>
                    <Text size="small">
                        {t('board.waitingCount', {
                            count: board?.waiting ?? 0,
                        })}{' '}
                        ·{' '}
                        {t('board.attentionCount', {
                            count: board?.attention ?? 0,
                        })}
                    </Text>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                    <SoundSwitch jobs={board?.jobs} />
                    <Button
                        isLoading={
                            isAsking || (isFetching && board === undefined)
                        }
                        onClick={() => void askAgain()}
                        size="small"
                        variant="secondary"
                    >
                        {t('board.refresh')}
                    </Button>
                    <Button asChild size="small" variant="secondary">
                        <a
                            href={PRINT_ADDRESSES.test({
                                kind: FileKind.Html,
                                paper: settings.paper,
                                prints: true,
                            })}
                            rel="noopener noreferrer"
                            target="_blank"
                            title={t('preview.browserNotice')}
                        >
                            {t('board.testPrint')}
                        </a>
                    </Button>
                </div>
            </Container>
            {isOld && (
                <Alert role="alert" variant="warning">
                    {board && (
                        <Text size="small">
                            {t('board.old', {
                                time: momentText(readAt.toISOString()),
                            })}
                        </Text>
                    )}
                    <Text size="small">
                        {t(
                            isSessionOver
                                ? 'problems.session_expired'
                                : 'problems.invalid_answer',
                        )}
                    </Text>
                </Alert>
            )}
            {board && <Stations board={board} now={now} onChanged={refetch} />}
            <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <Container
                    className={`overflow-hidden p-0 ${selectedId === null ? '' : 'max-lg:hidden'}`}
                    data-keeps-nothing
                >
                    <Tabs
                        onValueChange={(chosen) => {
                            const next = Object.values(JobFilter).find(
                                (one) => one === chosen,
                            );
                            if (next) {
                                setFilter(next);
                            }
                        }}
                        value={filter}
                    >
                        <Tabs.List className="flex-wrap px-6 pt-4">
                            {Object.values(JobFilter).map((one) => (
                                <Tabs.Trigger
                                    aria-controls={undefined}
                                    key={one}
                                    value={one}
                                >
                                    {t(`filters.${one}`)}
                                </Tabs.Trigger>
                            ))}
                        </Tabs.List>
                    </Tabs>
                    {board === undefined && !isOld ? (
                        <Text className="px-6 py-4" size="small">
                            {t('board.loading')}
                        </Text>
                    ) : (
                        <JobList
                            jobs={jobs}
                            now={now}
                            onSelect={setSelectedId}
                            onWords={setWords}
                            selectedId={selected?.id ?? null}
                            settings={settings}
                            stations={board?.stations ?? []}
                            words={words}
                        />
                    )}
                    {all.length >= FINISHED_SHOWN && (
                        <Text className="px-6 py-4" size="small">
                            {t('board.moreJobs')}
                        </Text>
                    )}
                </Container>
                <div className={selectedId === null ? 'max-lg:hidden' : ''}>
                    <ReceiptPreview
                        job={selected}
                        onBack={() => setSelectedId(null)}
                    />
                </div>
            </div>
            {board && (
                <OwnerOnly>
                    <PrintSettings stations={board.stations} />
                </OwnerOnly>
            )}
        </div>
    );
}

export const config = defineRouteConfig({
    icon: DocumentText,
    label: 'menu',
    translationNs: 'printing',
});

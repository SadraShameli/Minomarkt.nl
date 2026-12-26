import { defineRouteConfig } from '@medusajs/admin-sdk';
import { DocumentText } from '@medusajs/icons';
import {
    Alert,
    Button,
    Container,
    Heading,
    Tabs,
    Text,
} from '@medusajs/ui';
import { PrintingSettings } from '@minomarkt/shared/settings/printing';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isActive } from '../../../modules/printing/job-machine.ts';
import { OwnerOnly } from '../../components/access/owner-only.tsx';
import { momentText } from '../../lib/moment-text.ts';
import { FileKind, PRINT_ADDRESSES } from '../../lib/printing/api.ts';
import {
    JobFilter,
    needsAttention,
    showJobs,
} from '../../lib/printing/show-jobs.ts';
import { usePrintBoard } from '../../lib/printing/use-print-board.ts';
import { JobList } from './job-list.tsx';
import { PrintSettings } from './print-settings.tsx';
import { ReceiptPreview } from './receipt-preview.tsx';
import { SoundSwitch } from './sound-switch.tsx';
import { Stations } from './stations.tsx';

const FINISHED_SHOWN = 100;

export default function PrintingPage() {
    const { t } = useTranslation('printing');
    const { board, isFetching, isOld, isSessionOver, now, readAt, refetch } =
        usePrintBoard();
    const [filter, setFilter] = useState<JobFilter>(JobFilter.Queue);
    const [words, setWords] = useState('');
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const all = board?.jobs ?? [];
    const jobs = showJobs(all, filter, words);
    const selected =
        all.find(({ id }) => id === selectedId) ?? jobs[0] ?? null;
    const settings = board?.settings ?? PrintingSettings.parse({});

    return (
        <div className="flex flex-col gap-y-3">
            <Container className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <Heading>{t('board.title')}</Heading>
                    <Text size="small">
                        {t('board.waitingCount', {
                            count: all.filter(isActive).length,
                        })}{' '}
                        ·{' '}
                        {t('board.attentionCount', {
                            count: all.filter(needsAttention).length,
                        })}
                    </Text>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                    <SoundSwitch jobs={board?.jobs} />
                    <Button
                        disabled={isFetching && board === undefined}
                        onClick={() => void refetch()}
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
                <Alert variant="warning">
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
            {board && (
                <Stations board={board} now={now} onChanged={refetch} />
            )}
            <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <Container
                    className={`overflow-hidden p-0 ${selectedId === null ? '' : 'max-lg:hidden'}`}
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
                                <Tabs.Trigger key={one} value={one}>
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

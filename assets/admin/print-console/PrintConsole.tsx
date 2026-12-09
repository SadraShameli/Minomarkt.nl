import {
    useCallback,
    useEffect,
    useMemo,
    useState,
    useSyncExternalStore,
} from 'react';

import type {
    PrintBoard,
    PrintConfig,
    PrintJob,
    PrintSettings,
} from '~/printing/contracts';

import { PrintAnnouncements } from '~/admin/print-console/PrintAnnouncements';
import { PrintApi } from '~/admin/print-console/PrintApi';
import { PrintClock } from '~/admin/print-console/PrintClock';
import { PrinterSettings } from '~/admin/print-console/PrinterSettings';
import { PrintJobList } from '~/admin/print-console/PrintJobList';
import { PrintJobPolicy } from '~/admin/print-console/PrintJobPolicy';
import { PrintTime } from '~/admin/print-console/PrintTime';
import { ReceiptLink } from '~/admin/print-console/ReceiptLink';
import { ReceiptPreview } from '~/admin/print-console/ReceiptPreview';
import { JobState, PaperLayout } from '~/printing/protocol';

const Filter = {
    Queue: 'queue',
    Attention: 'attention',
    History: 'history',
    All: 'all',
} as const;
type Filter = (typeof Filter)[keyof typeof Filter];
const POLL_MS = 5000;
export function PrintConsole({ config }: { config: PrintConfig }) {
    const api = useMemo(
        () => new PrintApi(config.restRoot, config.labels),
        [config.restRoot, config.labels],
    );
    const l = config.labels;
    const announcements = useMemo(() => new PrintAnnouncements(), []);
    const [soundEnabled, setSoundEnabled] = useState(false);
    const [soundError, setSoundError] = useState(false);
    const time = useMemo(
        () => new PrintTime(config.timeZone),
        [config.timeZone],
    );
    const [board, setBoard] = useState<
        (PrintBoard & { receivedAt: number }) | null
    >(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [filter, setFilter] = useState<Filter>(Filter.Queue);
    const [query, setQuery] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [settingsDraft, setSettingsDraft] = useState<PrintSettings | null>(
        null,
    );
    const settings = settingsDraft ??
        board?.settings ?? {
            layout: PaperLayout.Thermal,
            stationId: '',
            automatic: false,
        };
    const setSettings = setSettingsDraft;
    const clock = useSyncExternalStore(
        PrintClock.subscribe,
        PrintClock.snapshot,
    );

    const refresh = useCallback(
        async (signal?: AbortSignal): Promise<void> => {
            const next = await api.board(signal);
            if (signal?.aborted) return;
            setBoard({ ...next, receivedAt: Date.now() });
            setError('');
            try {
                announcements.announce(next.jobs);
            } catch {
                setSoundEnabled(false);
                setSoundError(true);
            }
        },
        [api, announcements],
    );

    useEffect(
        () => () => {
            void announcements
                .close()
                .catch(() => console.warn(l.soundUnavailable));
        },
        [announcements, l.soundUnavailable],
    );

    useEffect(() => {
        const abort = new AbortController();
        let timer: ReturnType<typeof setTimeout> | undefined;
        const poll = async (): Promise<void> => {
            try {
                await refresh(abort.signal);
            } catch (reason) {
                if (!abort.signal.aborted)
                    setError(
                        reason instanceof Error
                            ? reason.message
                            : l.sessionExpired,
                    );
            }
            if (!abort.signal.aborted)
                timer = setTimeout(() => {
                    void poll();
                }, POLL_MS);
        };
        void poll();
        return () => {
            abort.abort();
            if (timer) clearTimeout(timer);
        };
    }, [refresh, l.sessionExpired]);

    const now = board
        ? board.now + Math.max(0, Math.floor((clock - board.receivedAt) / 1000))
        : Math.floor(clock / 1000);
    const jobs = (board?.jobs ?? [])
        .filter((job) => {
            const matches = `${job.number} ${job.customer} ${job.id}`
                .toLocaleLowerCase()
                .includes(query.toLocaleLowerCase());
            return (
                matches &&
                (filter === Filter.All ||
                    (filter === Filter.Queue &&
                        !PrintJobPolicy.terminal(job.status)) ||
                    (filter === Filter.Attention &&
                        PrintJobPolicy.attention(job.status)) ||
                    (filter === Filter.History &&
                        PrintJobPolicy.terminal(job.status)))
            );
        })
        .sort((a, b) => {
            if (filter === Filter.History) return b.updatedAt - a.updatedAt;
            return (
                (a.pickupEnd ?? Number.MAX_SAFE_INTEGER) -
                    (b.pickupEnd ?? Number.MAX_SAFE_INTEGER) ||
                a.orderedAt - b.orderedAt
            );
        });

    const selected =
        jobs.find((job) => job.id === selectedId) ?? jobs[0] ?? null;

    async function act<T>(action: () => Promise<T>): Promise<T | undefined> {
        if (busy) return;
        setBusy(true);
        try {
            const result = await action();
            try {
                await refresh();
            } catch (reason) {
                setError(
                    reason instanceof Error ? reason.message : l.sessionExpired,
                );
            }
            return result;
        } catch (reason) {
            setError(
                reason instanceof Error ? reason.message : l.sessionExpired,
            );
        } finally {
            setBusy(false);
        }
    }

    function release(job: PrintJob): void {
        if (
            job.status === JobState.Uncertain &&
            !window.confirm(l.uncertainConfirm)
        )
            return;
        void act(() =>
            api.activate(
                job.id,
                job.attempt > 0 ? job.stationId : settings.stationId,
                job.attempt > 0 ? job.layout : settings.layout,
                job.status === JobState.Uncertain,
            ),
        );
    }

    const pendingCount =
        board?.jobs.filter((job) => !PrintJobPolicy.terminal(job.status))
            .length ?? 0;
    const attentionCount =
        board?.jobs.filter((job) => PrintJobPolicy.attention(job.status))
            .length ?? 0;

    return (
        <>
            <header className="mino-print-console__header">
                <div>
                    <h1>{l.queue}</h1>
                    <p>
                        {pendingCount} {l.pending.toLocaleLowerCase()} ·{' '}
                        {attentionCount} {l.attention.toLocaleLowerCase()}
                    </p>
                </div>
                <button
                    type="button"
                    className="button"
                    disabled={busy}
                    onClick={() => {
                        void act(() => refresh());
                    }}
                >
                    {l.refresh}
                </button>
            </header>
            {error && (
                <div className="mino-print-console__error" role="alert">
                    {error}
                </div>
            )}
            {soundError && (
                <p role="alert" className="mino-print-console__warning">
                    {l.soundUnavailable}
                </p>
            )}
            <PrinterSettings
                stations={board?.stations ?? []}
                settings={settings}
                labels={l}
                now={now}
                busy={busy}
                onChange={setSettings}
                onSave={() => {
                    void act(async () => {
                        await api.settings(settings);
                        setSettingsDraft(null);
                    });
                }}
                onRevoke={(station) => {
                    void act(() => api.revoke(station.id));
                }}
                onPair={(name, layout) => act(() => api.pair(name, layout))}
            />
            <div className="mino-print-console__toolbar">
                <label>
                    <input
                        type="checkbox"
                        checked={soundEnabled}
                        onChange={(event) => {
                            const enabled = event.target.checked;
                            void announcements
                                .enable(enabled)
                                .then((active) => {
                                    setSoundEnabled(active);
                                    setSoundError(false);
                                })
                                .catch(() => {
                                    setSoundEnabled(false);
                                    setSoundError(true);
                                });
                        }}
                    />
                    {l.sound}
                </label>
                <a
                    className="button"
                    href={ReceiptLink.withLayout(
                        config.testReceiptUrl,
                        settings.layout,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={l.browserNotice}
                >
                    {l.testPrint}
                </a>
                <input
                    className="mino-print-console__search"
                    type="search"
                    placeholder={l.search}
                    aria-label={l.search}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                />
                <select
                    aria-label={l.all}
                    value={filter}
                    onChange={(event) => {
                        const value = event.target.value;
                        if (
                            Object.values(Filter).some((item) => item === value)
                        )
                            setFilter(
                                value === Filter.All
                                    ? Filter.All
                                    : value === Filter.Attention
                                      ? Filter.Attention
                                      : value === Filter.History
                                        ? Filter.History
                                        : Filter.Queue,
                            );
                    }}
                >
                    <option value={Filter.Queue}>{l.queue}</option>
                    <option value={Filter.Attention}>{l.attention}</option>
                    <option value={Filter.History}>{l.history}</option>
                    <option value={Filter.All}>{l.all}</option>
                </select>
            </div>
            <div
                className={`mino-print-console__workspace${selectedId ? ' is-detail' : ''}`}
            >
                <PrintJobList
                    jobs={jobs}
                    stations={board?.stations ?? []}
                    time={time}
                    selectedId={selected?.id}
                    labels={l}
                    now={now}
                    busy={busy}
                    settings={settings}
                    loading={!board}
                    capped={(board?.jobs.length ?? 0) >= 100}
                    onSelect={setSelectedId}
                    onRelease={release}
                    onCancel={(job) => {
                        void act(() => api.cancel(job.id));
                    }}
                    onReprint={(job) => {
                        void act(() =>
                            api.reprint(
                                job,
                                settings.stationId,
                                settings.layout,
                            ),
                        );
                    }}
                />
                <ReceiptPreview
                    key={selected?.id ?? 'empty'}
                    job={selected}
                    time={time}
                    labels={l}
                    onBack={() => setSelectedId(null)}
                />
            </div>
        </>
    );
}

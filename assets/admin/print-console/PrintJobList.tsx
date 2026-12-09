import type { PrintTime } from '~/admin/print-console/PrintTime';
import type {
    PrintJob,
    PrintLabels,
    PrintSettings,
    PrintStation,
} from '~/printing/contracts';

import { PrintAge } from '~/admin/print-console/PrintAge';
import { PrintJobPolicy } from '~/admin/print-console/PrintJobPolicy';
import { PaperFormat } from '~/printing/PaperFormat';
import { JobState } from '~/printing/protocol';

interface Props {
    time: PrintTime;
    jobs: PrintJob[];
    stations: PrintStation[];
    selectedId: string | undefined;
    labels: PrintLabels;
    now: number;
    busy: boolean;
    settings: PrintSettings;
    loading: boolean;
    capped: boolean;
    onSelect(id: string): void;
    onRelease(job: PrintJob): void;
    onCancel(job: PrintJob): void;
    onReprint(job: PrintJob): void;
}

export function PrintJobList({
    jobs,
    stations,
    time,
    selectedId,
    labels: l,
    now,
    busy,
    settings,
    loading,
    capped,
    onSelect,
    onRelease,
    onCancel,
    onReprint,
}: Props) {
    return (
        <section className="mino-print-console__queue" aria-label={l.queue}>
            {loading && <p>{l.loading}</p>}
            {!loading && jobs.length === 0 && <p>{l.empty}</p>}
            {jobs.map((job) => (
                <article
                    key={job.id}
                    className={`mino-print-console__order${selectedId === job.id ? ' is-selected' : ''}`}
                >
                    <div className="mino-print-console__order-heading">
                        <button
                            type="button"
                            className="button-link mino-print-console__select-order"
                            onClick={() => onSelect(job.id)}
                        >
                            <strong>#{job.number}</strong> {job.customer}
                        </button>
                        <strong>{job.total}</strong>
                    </div>
                    <div className="mino-print-console__order-meta">
                        <a href={job.editUrl}>
                            {l.created}: {time.label(job.orderedAt)}
                        </a>
                        <span>{PrintAge.format(now, job.orderedAt)}</span>
                        <span>
                            {l.payment}: {job.paymentStatus} ·{' '}
                            {job.paymentMethod}
                        </span>
                        <span>{job.orderStatus}</span>
                        <span>
                            {l.printer}:{' '}
                            {stations.find(
                                (station) => station.id === job.stationId,
                            )?.name ?? l.none}{' '}
                            · {PaperFormat.label(job.layout)}
                        </span>
                    </div>
                    <div className="mino-print-console__pickup">
                        <strong>
                            {l.pickup}:{' '}
                            {job.pickupAt
                                ? time.label(job.pickupAt)
                                : l.noPickup}
                        </strong>
                        {job.pickupEnd && (
                            <span>
                                {l.deadline}: {time.label(job.pickupEnd)}
                            </span>
                        )}
                        {job.pickupEnd &&
                            job.pickupEnd < now &&
                            !PrintJobPolicy.terminal(job.status) && (
                                <span className="mino-print-console__warning">
                                    {l.overdue}
                                </span>
                            )}
                    </div>
                    <p className="mino-print-console__job-status">
                        {job.statusLabel} ·{' '}
                        <time
                            dateTime={new Date(
                                job.updatedAt * 1000,
                            ).toISOString()}
                        >
                            {time.label(job.updatedAt)}
                        </time>
                        {job.attempt > 0
                            ? ` · ${l.attempt} ${job.attempt}`
                            : ''}{' '}
                        <span>{job.message}</span>
                    </p>
                    <div className="mino-print-console__actions">
                        <a
                            className="button"
                            href={job.previewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`${l.preview} #${job.number}`}
                        >
                            {l.preview}
                        </a>
                        {PrintJobPolicy.releasable(job.status) && (
                            <button
                                type="button"
                                className="button button-primary"
                                disabled={
                                    busy ||
                                    !job.printable ||
                                    (!settings.stationId && job.attempt === 0)
                                }
                                onClick={() => onRelease(job)}
                            >
                                {job.status === JobState.Held
                                    ? l.print
                                    : l.retry}
                            </button>
                        )}
                        {PrintJobPolicy.cancellable(job.status) && (
                            <button
                                type="button"
                                className="button"
                                disabled={busy}
                                onClick={() => onCancel(job)}
                            >
                                {l.cancel}
                            </button>
                        )}
                        {PrintJobPolicy.terminal(job.status) && (
                            <button
                                type="button"
                                className="button"
                                disabled={
                                    busy ||
                                    !job.printable ||
                                    !settings.stationId
                                }
                                onClick={() => onReprint(job)}
                            >
                                {l.reprint}
                            </button>
                        )}
                    </div>
                </article>
            ))}
            {capped && <p>{l.moreJobs}</p>}
        </section>
    );
}

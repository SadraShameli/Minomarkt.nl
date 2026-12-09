import { useState } from 'react';

import type { PrintTime } from '~/admin/print-console/PrintTime';
import type { PrintJob, PrintLabels } from '~/printing/contracts';

import { PaperSelect } from '~/admin/print-console/PaperSelect';
import { ReceiptLink } from '~/admin/print-console/ReceiptLink';
import { PaperLayout } from '~/printing/protocol';

export function ReceiptPreview({
    job,
    time,
    labels: l,
    onBack,
}: {
    job: PrintJob | null;
    time: PrintTime;
    labels: PrintLabels;
    onBack(): void;
}) {
    const [override, setOverride] = useState<PaperLayout | null>(null);
    const format = override ?? job?.layout ?? PaperLayout.Thermal;
    return (
        <aside className="mino-print-console__detail" aria-label={l.preview}>
            {job ? (
                <>
                    <div className="mino-print-console__back">
                        <button
                            className="button"
                            type="button"
                            onClick={onBack}
                        >
                            {l.back}
                        </button>
                    </div>
                    <h2 className="mino-print-console__detail-heading">
                        #{job.number} · {l.preview}
                    </h2>
                    <label className="mino-print-console__field">
                        {l.previewFormat}
                        <PaperSelect value={format} onChange={setOverride} />
                    </label>
                    <p className="mino-print-console__notice">
                        {l.previewFormatHelp}
                    </p>
                    <iframe
                        className="mino-print-console__preview"
                        key={`${job.id}:${format}`}
                        src={ReceiptLink.withLayout(job.previewUrl, format)}
                        title={`${l.preview} #${job.number}`}
                        sandbox="allow-same-origin"
                    />
                    <p>
                        <a
                            className="button"
                            href={ReceiptLink.withLayout(
                                job.browserPrintUrl,
                                format,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            {l.browserPrint}
                        </a>
                    </p>
                    <p className="mino-print-console__notice">
                        {l.browserNotice}
                    </p>
                    <p className="mino-print-console__job-reference">
                        {l.jobId}: <code>{job.id}</code>
                    </p>
                    <h3>{l.jobHistory}</h3>
                    <ol className="mino-print-console__history">
                        {job.history.map((event, index) => (
                            <li
                                className="mino-print-console__event"
                                key={`${event.at}:${index}`}
                            >
                                <time
                                    dateTime={new Date(
                                        event.at * 1000,
                                    ).toISOString()}
                                >
                                    {time.label(event.at)}
                                </time>
                                <span>{event.message}</span>
                            </li>
                        ))}
                    </ol>
                    {job.printerJobId && (
                        <p className="mino-print-console__job-reference">
                            {l.printerJobId}: <code>{job.printerJobId}</code>
                        </p>
                    )}
                </>
            ) : (
                <p>{l.selectOrder}</p>
            )}
            <p className="mino-print-console__notice">{l.submissionNotice}</p>
        </aside>
    );
}

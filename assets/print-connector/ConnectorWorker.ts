import { setTimeout as delay } from 'node:timers/promises';

import type { ConnectorClient } from '~/print-connector/ConnectorClient';
import type { PrinterAdapter } from '~/print-connector/PrinterAdapter';
import type { PrintJournal } from '~/print-connector/PrintJournal';
import type { ClaimedJob } from '~/printing/contracts';
import type { JobState as JobStateType } from '~/printing/protocol';

import { ConnectorError } from '~/print-connector/ConnectorError';
import { JobState } from '~/printing/protocol';

export class ConnectorWorker {
    private static readonly POLL_MS = 5000;
    private static readonly HEARTBEAT_MS = 20000;
    private static readonly REPORT_ATTEMPTS = 3;

    constructor(
        private readonly client: ConnectorClient,
        private readonly printer: PrinterAdapter,
        private readonly journal: PrintJournal,
    ) {}

    async run(signal: AbortSignal, once: boolean): Promise<void> {
        do {
            try {
                await this.printer.preflight();
                const claim = await this.client.claim();
                if (claim.job) await this.process(claim.job);
            } catch (error) {
                const message =
                    error instanceof ConnectorError
                        ? error.message
                        : 'Connectorfout. Controleer de lokale installatie.';
                console.error(message);
                try {
                    await this.client.heartbeat(message);
                } catch {
                    console.error(
                        'Printerstatus kon niet naar de site worden verzonden.',
                    );
                }
            }
            if (once || signal.aborted) break;
            try {
                await delay(ConnectorWorker.POLL_MS, undefined, { signal });
            } catch {
                break;
            }
        } while (!signal.aborted);
    }

    private async process(job: ClaimedJob): Promise<void> {
        let status: JobStateType = JobState.Failed;
        let message = '';
        let printerJobId = '';
        let entered = false;
        let submissionStarted = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let stopped = false;
        const heartbeat = async (): Promise<void> => {
            try {
                await this.client.heartbeat('', job);
            } catch {
                console.error('De taakreservering kon niet worden verlengd.');
            }
            if (!stopped)
                timer = setTimeout(() => {
                    void heartbeat();
                }, ConnectorWorker.HEARTBEAT_MS);
        };
        try {
            this.journal.begin(job);
            entered = true;
            timer = setTimeout(() => {
                void heartbeat();
            }, ConnectorWorker.HEARTBEAT_MS);
            const prepared = await this.printer.prepare(job);
            await this.client.begin(job);
            this.journal.record(job, JobState.Submitting);
            submissionStarted = true;
            const result = await this.printer.submit(prepared);
            status = JobState.Submitted;
            message = result.message;
            printerJobId = result.printerJobId;
        } catch (error) {
            status =
                error instanceof ConnectorError
                    ? error.uncertain
                        ? JobState.Uncertain
                        : JobState.Failed
                    : submissionStarted
                      ? JobState.Uncertain
                      : JobState.Failed;
            message =
                error instanceof ConnectorError
                    ? error.message
                    : 'Lokale verwerking mislukt. Controleer het printstation.';
        } finally {
            stopped = true;
            if (timer) clearTimeout(timer);
        }
        if (entered) {
            try {
                this.journal.record(job, status, printerJobId);
            } catch {
                console.error(
                    'Het lokale journaal is niet bijgewerkt. De taak wordt niet opnieuw afgedrukt.',
                );
            }
        }
        for (
            let attempt = 0;
            attempt < ConnectorWorker.REPORT_ATTEMPTS;
            attempt++
        ) {
            try {
                await this.client.result(job, status, message, printerJobId);
                console.info(`${job.id}: ${status}`);
                return;
            } catch {
                if (attempt + 1 < ConnectorWorker.REPORT_ATTEMPTS)
                    await delay(1000);
            }
        }
        console.error(
            'Printerresultaat niet bevestigd door de site. Geen automatische herdruk; controleer de taakgeschiedenis.',
        );
    }
}

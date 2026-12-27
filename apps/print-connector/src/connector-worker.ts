import { setTimeout as delay } from 'node:timers/promises';

import type { ClaimedJob } from '@minomarkt/shared/shapes/print-connector';
import { JobState } from '@minomarkt/shared/values/order';

import type { ConnectorClient, PrintOutcome } from './connector-client.ts';
import { ConnectorError } from './connector-error.ts';
import type { PrintJournal } from './print-journal.ts';
import type { PrinterAdapter } from './printer-adapter.ts';

const POLL_MS = 5000;
const HEARTBEAT_MS = 20_000;
const REPORT_ATTEMPTS = 3;
const REPORT_WAIT_MS = 1000;

async function hasWaited(ms: number, signal: AbortSignal): Promise<boolean> {
    try {
        await delay(ms, undefined, { signal });
        return true;
    } catch {
        return false;
    }
}

function outcomeOf(error: unknown, isSubmitting: boolean): PrintOutcome {
    const isKnown = error instanceof ConnectorError;
    const isUncertain = isKnown ? error.isUncertain : isSubmitting;
    return {
        message: isKnown
            ? error.message
            : 'Lokale verwerking mislukt. Controleer het printstation.',
        printerJobId: '',
        status: isUncertain ? JobState.Uncertain : JobState.Failed,
    };
}

export class ConnectorWorker {
    public constructor(
        private readonly client: ConnectorClient,
        private readonly printer: PrinterAdapter,
        private readonly journal: PrintJournal,
    ) {}

    public async run(signal: AbortSignal, isOnce: boolean): Promise<void> {
        await this.work();
        while (!isOnce && (await hasWaited(POLL_MS, signal))) {
            await this.work();
        }
    }

    private async work(): Promise<void> {
        try {
            await this.printer.preflight();
            const job = await this.client.claim();
            if (job !== null) {
                await this.report(job, await this.print(job));
            }
        } catch (error) {
            await this.tellFault(
                error instanceof ConnectorError
                    ? error.message
                    : 'Connectorfout. Controleer de lokale installatie.',
            );
        }
    }

    private async tellFault(message: string): Promise<void> {
        console.error(message);
        try {
            await this.client.heartbeat(message);
        } catch {
            console.error(
                'Printerstatus kon niet naar de site worden verzonden.',
            );
        }
    }

    private async print(job: ClaimedJob): Promise<PrintOutcome> {
        try {
            this.journal.begin(job);
        } catch (error) {
            return outcomeOf(error, false);
        }
        const outcome = await this.printOnce(job);
        try {
            this.journal.record(job, outcome.status, outcome.printerJobId);
        } catch {
            console.error(
                'Het lokale journaal is niet bijgewerkt. De taak wordt niet opnieuw afgedrukt.',
            );
        }
        return outcome;
    }

    private async printOnce(job: ClaimedJob): Promise<PrintOutcome> {
        const lease = new AbortController();
        void this.keepLease(job, lease.signal);
        let isSubmitting = false;
        try {
            const prepared = await this.printer.prepare(job);
            await this.client.begin(job);
            this.journal.record(job, JobState.Submitting);
            isSubmitting = true;
            const submission = await this.printer.submit(prepared);
            return { ...submission, status: JobState.Submitted };
        } catch (error) {
            return outcomeOf(error, isSubmitting);
        } finally {
            lease.abort();
        }
    }

    private async keepLease(
        job: ClaimedJob,
        signal: AbortSignal,
    ): Promise<void> {
        while (await hasWaited(HEARTBEAT_MS, signal)) {
            try {
                await this.client.heartbeat('', job);
            } catch {
                console.error('De taakreservering kon niet worden verlengd.');
            }
        }
    }

    private async report(
        job: ClaimedJob,
        outcome: PrintOutcome,
    ): Promise<void> {
        for (let attempt = 1; attempt <= REPORT_ATTEMPTS; attempt += 1) {
            try {
                await this.client.report(job, outcome);
                console.info(`${job.id}: ${outcome.status}`);
                return;
            } catch {
                if (attempt < REPORT_ATTEMPTS) {
                    await delay(REPORT_WAIT_MS);
                }
            }
        }
        console.error(
            'Printerresultaat niet bevestigd door de site. Geen automatische herdruk; controleer de taakgeschiedenis.',
        );
    }
}

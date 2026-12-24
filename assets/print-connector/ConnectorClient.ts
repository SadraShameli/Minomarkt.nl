import type * as z from 'zod/mini';

import type { ClaimedJob } from '~/printing/contracts';
import type { JobState } from '~/printing/protocol';

import { ConnectorError } from '~/print-connector/ConnectorError';
import { claimSchema, okSchema } from '~/printing/contracts';
import { PrintConnectorRoute } from '~/printing/protocol';

export class ConnectorClient {
    private static readonly TIMEOUT_MS = 15000;

    constructor(
        private readonly site: URL,
        private readonly station: string,
        private readonly key: string,
    ) {}

    claim() {
        return this.call(PrintConnectorRoute.Claim, claimSchema, {});
    }

    heartbeat(message = '', job?: ClaimedJob) {
        return this.call(PrintConnectorRoute.Heartbeat, okSchema, {
            message,
            ...(job ? this.lease(job) : {}),
        });
    }

    begin(job: ClaimedJob) {
        return this.call(PrintConnectorRoute.Begin, okSchema, this.lease(job));
    }

    result(
        job: ClaimedJob,
        status: JobState,
        message: string,
        printerJobId: string,
    ) {
        return this.call(PrintConnectorRoute.Result, okSchema, {
            ...this.lease(job),
            status,
            message,
            printerJobId,
        });
    }

    async stylesheet(url: string): Promise<string> {
        const target = new URL(url);
        if (target.origin !== this.site.origin)
            throw new ConnectorError(
                'De bonstijl hoort niet bij de gekoppelde site.',
            );
        const response = await fetch(target, {
            headers: { Accept: 'text/css' },
            redirect: 'error',
            signal: AbortSignal.timeout(ConnectorClient.TIMEOUT_MS),
        });
        if (
            !response.ok ||
            !response.headers.get('content-type')?.includes('text/css')
        )
            throw new ConnectorError(
                'De bonstijl kon niet als stylesheet worden opgehaald.',
            );
        return response.text();
    }

    private lease(job: ClaimedJob) {
        return {
            jobId: job.id,
            leaseToken: job.leaseToken,
            attempt: job.attempt,
        };
    }

    private async call<T>(
        path: PrintConnectorRoute,
        schema: z.ZodMiniType<T>,
        body: Record<string, string | number>,
    ): Promise<T> {
        let response: Response;
        try {
            response = await fetch(
                new URL(`wp-json/mino/v1/print/connector/${path}`, this.site),
                {
                    method: 'POST',
                    redirect: 'error',
                    signal: AbortSignal.timeout(ConnectorClient.TIMEOUT_MS),
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Mino-Print-Station': this.station,
                        'X-Mino-Print-Key': this.key,
                    },
                    body: JSON.stringify(body),
                },
            );
        } catch {
            throw new ConnectorError('Verbinding met de printserver mislukt.');
        }
        if (!response.ok)
            throw new ConnectorError(
                `Printserver heeft de aanvraag geweigerd (${response.status}).`,
            );
        const raw: unknown = await response.json();
        const parsed = schema.safeParse(raw);
        if (!parsed.success)
            throw new ConnectorError(
                'De printserver gaf een ongeldig antwoord.',
            );
        return parsed.data;
    }
}

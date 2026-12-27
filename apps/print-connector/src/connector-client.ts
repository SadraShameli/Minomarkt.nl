import {
    ClaimAnswer,
    type ClaimedJob,
    DoneAnswer,
} from '@minomarkt/shared/shapes/print-connector';
import type { JobState } from '@minomarkt/shared/values/order';
import type * as z from 'zod';

import { ConnectorError } from './connector-error.ts';

const TIMEOUT_MS = 15_000;

type Action = 'begin' | 'claim' | 'heartbeat' | 'result';

export interface PrintOutcome {
    readonly message: string;
    readonly printerJobId: string;
    readonly status: JobState;
}

function leaseOf({ attempt, id, leaseToken }: ClaimedJob) {
    return { attempt, jobId: id, leaseToken };
}

export class ConnectorClient {
    public constructor(
        private readonly site: URL,
        private readonly station: string,
        private readonly key: string,
    ) {}

    public async claim(): Promise<ClaimedJob | null> {
        return (await this.call('claim', ClaimAnswer, {})).job;
    }

    public async heartbeat(message: string, job?: ClaimedJob): Promise<void> {
        await this.call('heartbeat', DoneAnswer, {
            message,
            ...(job && leaseOf(job)),
        });
    }

    public async begin(job: ClaimedJob): Promise<void> {
        await this.call('begin', DoneAnswer, leaseOf(job));
    }

    public async report(job: ClaimedJob, outcome: PrintOutcome): Promise<void> {
        await this.call('result', DoneAnswer, { ...leaseOf(job), ...outcome });
    }

    public async readStylesheet(address: string): Promise<string> {
        const target = new URL(address);
        if (target.origin !== this.site.origin) {
            throw new ConnectorError(
                'De bonstijl hoort niet bij de gekoppelde site.',
            );
        }
        const response = await fetch(target, {
            headers: { Accept: 'text/css' },
            redirect: 'error',
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        const kind = response.headers.get('content-type');
        if (!response.ok || !kind?.includes('text/css')) {
            throw new ConnectorError(
                'De bonstijl kon niet als stylesheet worden opgehaald.',
            );
        }
        return response.text();
    }

    private async call<Answer>(
        action: Action,
        schema: z.ZodType<Answer>,
        body: Readonly<Record<string, number | string>>,
    ): Promise<Answer> {
        const response = await this.send(action, JSON.stringify(body));
        if (!response.ok) {
            throw new ConnectorError(
                `Printserver heeft de aanvraag geweigerd (${response.status}).`,
            );
        }
        const answer = schema.safeParse(await response.json());
        if (!answer.success) {
            throw new ConnectorError(
                'De printserver gaf een ongeldig antwoord.',
            );
        }
        return answer.data;
    }

    private async send(action: Action, body: string): Promise<Response> {
        try {
            return await fetch(
                new URL(`/api/print/connector/${action}`, this.site),
                {
                    body,
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Mino-Print-Key': this.key,
                        'X-Mino-Print-Station': this.station,
                    },
                    method: 'POST',
                    redirect: 'error',
                    signal: AbortSignal.timeout(TIMEOUT_MS),
                },
            );
        } catch {
            throw new ConnectorError('Verbinding met de printserver mislukt.');
        }
    }
}

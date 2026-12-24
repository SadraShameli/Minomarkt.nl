import type * as z from 'zod/mini';

import type {
    PrintJob,
    PrintLabels,
    PrintSettings,
} from '~/printing/contracts';
import type { PaperLayout } from '~/printing/protocol';

import { PrintApiFailure } from '~/admin/print-console/PrintApiFailure';
import {
    boardSchema,
    errorSchema,
    okSchema,
    pairedSchema,
    requestedSchema,
} from '~/printing/contracts';
import { PrintConsoleRoute } from '~/printing/protocol';

declare global {
    interface Window {
        wp: {
            apiFetch<T>(options: {
                url: string;
                method: string;
                data?: Record<string, string | number | boolean>;
                signal?: AbortSignal;
            }): Promise<T>;
        };
    }
}

interface PrintIntent {
    readonly requestId: string;
    readonly stationId: string;
    readonly layout: PaperLayout;
}

export class PrintApi {
    private readonly intents = new Map<string, PrintIntent>();
    constructor(
        private readonly root: string,
        private readonly labels: PrintLabels,
    ) {}

    async board(signal?: AbortSignal) {
        const board = await this.request(
            PrintConsoleRoute.Board,
            boardSchema,
            undefined,
            signal,
        );
        for (const [originId, intent] of this.intents) {
            if (board.jobs.some((job) => job.requestId === intent.requestId))
                this.intents.delete(originId);
        }
        return board;
    }

    activate(
        jobId: string,
        stationId: string,
        layout: PaperLayout,
        confirmUncertain: boolean,
    ) {
        return this.request(PrintConsoleRoute.Activate, requestedSchema, {
            jobId,
            stationId,
            layout,
            confirmUncertain,
        });
    }

    async reprint(job: PrintJob, stationId: string, layout: PaperLayout) {
        const intent = this.intents.get(job.id) ?? {
            requestId: crypto.randomUUID(),
            stationId,
            layout,
        };
        if (intent.stationId !== stationId || intent.layout !== layout)
            throw new PrintApiFailure(this.labels.pendingRequest);
        this.intents.set(job.id, intent);
        const result = await this.request(
            PrintConsoleRoute.Request,
            requestedSchema,
            {
                orderId: job.orderId,
                stationId: intent.stationId,
                layout: intent.layout,
                requestId: intent.requestId,
            },
        );
        this.intents.delete(job.id);
        return result;
    }

    cancel(jobId: string) {
        return this.request(PrintConsoleRoute.Cancel, requestedSchema, {
            jobId,
        });
    }

    settings(settings: PrintSettings) {
        return this.request(PrintConsoleRoute.Settings, okSchema, settings);
    }

    pair(name: string, layout: PaperLayout) {
        return this.request(PrintConsoleRoute.Pair, pairedSchema, {
            name,
            layout,
        });
    }

    revoke(stationId: string) {
        return this.request(PrintConsoleRoute.Revoke, okSchema, { stationId });
    }

    private async request<T>(
        path: PrintConsoleRoute,
        schema: z.ZodMiniType<T>,
        data?: Record<string, string | number | boolean>,
        signal?: AbortSignal,
    ): Promise<T> {
        try {
            const result = await window.wp.apiFetch<unknown>({
                url: new URL(`print/${path}`, this.root).href,
                method: data ? 'POST' : 'GET',
                data,
                signal,
            });
            return schema.parse(result);
        } catch (error) {
            if (signal?.aborted) throw error;
            const parsed = errorSchema.safeParse(error);
            throw new PrintApiFailure(
                parsed.success
                    ? parsed.data.message
                    : this.labels.invalidResponse,
            );
        }
    }
}

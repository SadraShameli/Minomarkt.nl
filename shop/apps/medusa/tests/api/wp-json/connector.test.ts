import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { describe, expect, it, vi } from 'vitest';

import { POST } from '../../../src/api/wp-json/mino/v1/print/connector/[action]/route.ts';
import { hashSecret } from '../../../src/modules/printing/stations.ts';

vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));

const KEY = 'a'.repeat(64);
const STATION = {
    id: '00000000-0000-4000-8000-000000000001',
    key_hash: hashSecret(KEY),
    name: 'Invented kitchen',
    on: true,
    paper: 'thermal',
};

async function ask(
    action: string,
    body: unknown,
    listPrintStations: () => Promise<unknown[]>,
) {
    const response = {
        json: vi.fn(),
        sendStatus: vi.fn(),
        setHeader: vi.fn(),
        status: vi.fn().mockReturnThis(),
    };
    await POST(
        {
            body,
            get: (name: string) => (name.endsWith('key') ? KEY : STATION.id),
            params: { action },
            scope: {
                resolve: () => ({
                    listPrintJobs: async () => [],
                    listPrintStations,
                    noteStationSeen: vi.fn(),
                }),
            },
        } as unknown as MedusaRequest,
        response as unknown as MedusaResponse,
    );
    return response;
}

const known = async () => [STATION];

describe('the addresses of the connector', () => {
    it('answer 503 when the database is gone', async () => {
        const { json, status } = await ask('claim', {}, async () => {
            throw new Error('offline');
        });
        expect(status).toHaveBeenCalledWith(503);
        expect(json).toHaveBeenCalledWith(
            expect.objectContaining({ data: { status: 503 } }),
        );
    });

    it('answer 401 without a known station, and are never kept', async () => {
        const { json, setHeader, status } = await ask(
            'claim',
            {},
            async () => [],
        );
        expect(status).toHaveBeenCalledWith(401);
        expect(json).toHaveBeenCalledWith(
            expect.objectContaining({ code: 'rest_forbidden' }),
        );
        expect(setHeader).toHaveBeenCalledWith(
            'Cache-Control',
            'no-store, private',
        );
    });

    it('do not exist under another name', async () => {
        for (const action of ['toString', 'board']) {
            const { sendStatus } = await ask(action, {}, known);
            expect(sendStatus).toHaveBeenCalledWith(404);
        }
    });

    it('take a sign of life without a job', async () => {
        const { json } = await ask('heartbeat', { message: '' }, known);
        expect(json).toHaveBeenCalledWith({ ok: true });
    });

    it.each([
        ['heartbeat', { message: 'x'.repeat(192) }, 'Ongeldige printerstatus.'],
        ['begin', { attempt: 1 }, 'Ongeldige identificatie.'],
        [
            'result',
            {
                attempt: 1,
                jobId: STATION.id,
                leaseToken: KEY,
                message: '',
                printerJobId: '',
                status: 'printed',
            },
            'Ongeldige taakstatus.',
        ],
        [
            'begin',
            { attempt: 1, jobId: STATION.id, leaseToken: KEY },
            'De printtaak is gewijzigd. Vernieuw de wachtrij.',
        ],
    ])('refuse a wrong %s with its reason', async (action, body, message) => {
        const { json, status } = await ask(action, body, known);
        expect(status).toHaveBeenCalledWith(409);
        expect(json).toHaveBeenCalledWith({
            code: 'print_conflict',
            data: { status: 409 },
            message,
        });
    });
});

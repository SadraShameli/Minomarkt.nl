import { readBody } from '@minomarkt/medusa/tests/sent-request';
import { OAuth2Client } from 'google-auth-library';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { searchSource } from '~/workflows/reports/read/google/search';

const { googleClient, readSettings } = vi.hoisted(() => ({
    googleClient: vi.fn(),
    readSettings: vi.fn(),
}));

vi.mock('~/lib/google/client', () => ({ googleClient }));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings,
}));

const send = vi.fn<typeof fetch>();

function sentBodies(): unknown[] {
    return send.mock.calls.map(([, init]) => readBody(init));
}

function row(key: string, clicks: number, impressions = 100) {
    return { clicks, impressions, keys: [key] };
}

beforeEach(() => {
    vi.resetAllMocks();
    readSettings.mockResolvedValue({
        searchConsoleSite: 'sc-domain:example.test',
    });
    const client = new OAuth2Client({
        transporterOptions: {
            fetchImplementation: send,
            retryConfig: { retry: 0 },
        },
    });
    client.setCredentials({
        access_token: 'access',
        expiry_date: Date.now() + 3_600_000,
    });
    googleClient.mockResolvedValue(client);
});

describe('the figures of Google search', () => {
    it('are complete until the newest day of the past ten', async () => {
        send.mockResolvedValue(
            Response.json({
                rows: [row('2027-01-07', 3), row('2027-01-06', 8)],
            }),
        );
        expect(await searchSource.readLastDay('2027-01-09')).toBe('2027-01-07');
        expect(sentBodies()).toEqual([
            {
                dimensions: ['date'],
                endDate: '2027-01-08',
                startDate: '2026-12-30',
            },
        ]);
    });

    it('do not exist when no day has them', async () => {
        send.mockResolvedValue(Response.json({}));
        await expect(
            searchSource.readLastDay('2027-01-09'),
        ).rejects.toMatchObject({ fault: 'no_figures' });
    });

    it('are clicks, views and the three words with most clicks', async () => {
        send.mockImplementation(async (_address, init) => {
            const { dimensions } = z
                .object({ dimensions: z.array(z.string()) })
                .parse(readBody(init));
            return Response.json({
                rows:
                    dimensions.length === 0
                        ? [{ clicks: 12, impressions: 340 }]
                        : [row('kapsalon', 7), row('pizza', 2)],
            });
        });
        const figures = await searchSource.readFigures({
            from: '2027-01-07',
            to: '2027-01-07',
        });
        expect(figures).toEqual({
            figures: [
                { label: 'Klikken', value: 12 },
                { label: 'Vertoningen', value: 340 },
            ],
            words: [
                { clicks: 7, word: 'kapsalon' },
                { clicks: 2, word: 'pizza' },
            ],
        });
        expect(sentBodies()).toContainEqual(
            expect.objectContaining({ dimensions: ['query'], rowLimit: 3 }),
        );
    });

    it('are refused in another shape', async () => {
        send.mockResolvedValue(Response.json({ rows: [{ clicks: 'many' }] }));
        await expect(
            searchSource.readLastDay('2027-01-09'),
        ).rejects.toMatchObject({ fault: 'wrong_answer' });
    });
});

import { OAuth2Client } from 'google-auth-library';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    analyticsSource,
    channelOf,
} from '~/workflows/reports/read/google/analytics';
import { unavailableBlock } from '~/workflows/reports/read/google/source';

const { googleClient, readSettings } = vi.hoisted(() => ({
    googleClient: vi.fn(),
    readSettings: vi.fn(),
}));

vi.mock('~/lib/google/client', () => ({ googleClient }));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings,
}));

const DAY = { from: '2027-01-08', to: '2027-01-08' };
const send = vi.fn<typeof fetch>();

function visit(
    source: string,
    medium: string,
    campaign: string,
    count: string,
) {
    return {
        dimensionValues: [source, medium, campaign].map((value) => ({
            value,
        })),
        metricValues: [{ value: count }],
    };
}

function answerWith(body: object, status = 200): void {
    send.mockResolvedValue(Response.json(body, { status }));
}

beforeEach(() => {
    vi.resetAllMocks();
    readSettings.mockResolvedValue({ analyticsPropertyId: '1' });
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

describe('the channel of a visit', () => {
    it.each([
        ['google', 'organic', 'gbp_menu', 'profile'],
        ['thuisbezorgd.nl', 'referral', 'GBP_link', 'profile'],
        ['Thuisbezorgd.nl', 'referral', '(not set)', 'delivery'],
        ['google', 'organic', '(organic)', 'search'],
        ['google', 'cpc', 'zomer', 'other'],
        ['(direct)', '(none)', '(direct)', 'direct'],
        ['bing', 'organic', '(organic)', 'other'],
    ])('%s, %s, %s is %s', (source, medium, campaign, channel) => {
        expect(channelOf(source, medium, campaign)).toBe(channel);
    });
});

describe('the visitors', () => {
    it('are counted, with the visits of each channel', async () => {
        answerWith({
            reports: [
                {
                    rows: [
                        { metricValues: [{ value: '40' }, { value: '55' }] },
                    ],
                },
                {
                    rows: [
                        visit('google', 'organic', '(organic)', '30'),
                        visit('google', 'organic', 'gbp_menu', '10'),
                        visit('bing', 'organic', '(organic)', '5'),
                        visit('nieuwsbrief', 'email', 'x', '10'),
                    ],
                },
            ],
        });
        const { figures } = await analyticsSource.readFigures(DAY);
        expect(figures.map(({ value }) => value)).toEqual([
            40, 55, 30, 10, 0, 0, 15,
        ]);
    });

    it('are complete until yesterday', async () => {
        expect(await analyticsSource.readLastDay('2027-01-01')).toBe(
            '2026-12-31',
        );
    });

    it.each([
        ['another shape', { reports: [] }, 200, 'Probeer het later opnieuw.'],
        [
            'a refusal',
            { error: { code: 403, message: 'secret text' } },
            403,
            'Verbind Google opnieuw.',
        ],
    ])('are not available after %s', async (_name, body, status, reason) => {
        answerWith(body, status);
        const error: unknown = await analyticsSource
            .readFigures(DAY)
            .catch((thrown: unknown) => thrown);
        expect(unavailableBlock(analyticsSource, error)).toMatchObject({
            text: `Niet beschikbaar. ${reason}`,
        });
    });

    it('ask Google nothing without a property', async () => {
        readSettings.mockResolvedValue({ analyticsPropertyId: '' });
        await expect(analyticsSource.readFigures(DAY)).rejects.toMatchObject({
            fault: 'not_set_up',
        });
        expect(googleClient).not.toHaveBeenCalled();
    });
});

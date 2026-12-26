import type { Logger } from '@medusajs/framework/types';
import { PaymentType } from '@minomarkt/shared/shapes/measuring';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    AdConsent,
    GoogleFault,
    type OrderEvent,
    OrderEventName,
    readFault,
} from '../../../src/modules/google-analytics/schemas.ts';
import { GoogleAnalyticsProvider } from '../../../src/modules/google-analytics/service.ts';

const { readKey, readSettings } = vi.hoisted(() => ({
    readKey: vi.fn(),
    readSettings: vi.fn(),
}));

vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    readKey,
    readSettings,
}));

const SECRET = 'invented-secret';
const EVENT: OrderEvent = {
    event: OrderEventName.OrderPlaced,
    actor_id: '1234567890.1700000000',
    properties: {
        timestamp_micros: 1_799_496_000_000_000,
        consent: {
            ad_user_data: AdConsent.Denied,
            ad_personalization: AdConsent.Denied,
        },
        params: {
            transaction_id: '1042',
            currency: 'EUR',
            value: 21.5,
            payment_type: PaymentType.Ideal,
            items: [
                {
                    item_id: '17',
                    item_name: 'Invented toast',
                    price: 10.75,
                    quantity: 2,
                },
            ],
            engagement_time_msec: 1,
            session_id: '1700000001',
        },
    },
};

const info = vi.fn();
const send = vi.fn<typeof fetch>();
const provider = new GoogleAnalyticsProvider({
    logger: { info } as unknown as Logger,
});

async function thrownBy(event: object = EVENT): Promise<unknown> {
    try {
        await provider.track(event as OrderEvent);
    } catch (error) {
        return error;
    }
    throw new Error('The event was taken');
}

beforeEach(() => {
    vi.stubEnv('SHOP_MODE', 'live');
    vi.stubGlobal('fetch', send);
    send.mockResolvedValue(new Response(null, { status: 204 }));
    readSettings.mockResolvedValue({ measurementId: 'G-INVENTED1' });
    readKey.mockResolvedValue({ ok: true, value: SECRET });
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

describe('an event for Google Analytics', () => {
    it('is sent whole', async () => {
        await provider.track(EVENT);
        expect(send).toHaveBeenCalledOnce();
        const [address, request] = send.mock.calls[0] ?? [];
        const { origin, pathname, searchParams } = new URL(String(address));
        expect(origin + pathname).toBe(
            'https://www.google-analytics.com/mp/collect',
        );
        expect(Object.fromEntries(searchParams)).toEqual({
            measurement_id: 'G-INVENTED1',
            api_secret: SECRET,
        });
        expect(request?.method).toBe('POST');
        expect(JSON.parse(String(request?.body))).toEqual({
            client_id: EVENT.actor_id,
            timestamp_micros: EVENT.properties.timestamp_micros,
            consent: EVENT.properties.consent,
            events: [
                { name: 'order_placed', params: EVENT.properties.params },
            ],
        });
    });

    it.each([
        [400, GoogleFault.Wrong],
        [404, GoogleFault.Wrong],
        [302, GoogleFault.Wrong],
        [408, GoogleFault.TryAgain],
        [429, GoogleFault.TryAgain],
        [500, GoogleFault.TryAgain],
        [503, GoogleFault.TryAgain],
    ])('answers after %i: %s', async (status, fault) => {
        send.mockResolvedValue(new Response(null, { status }));
        expect(readFault(await thrownBy())).toMatchObject({ fault, status });
    });

    it('is tried again without an answer, and never shows the secret', async () => {
        send.mockRejectedValue(
            Object.assign(new Error(`No answer from ?api_secret=${SECRET}`), {
                path: `https://invented.example.test/?api_secret=${SECRET}`,
            }),
        );
        const error = await thrownBy();
        expect(readFault(error)).toMatchObject({
            fault: GoogleFault.TryAgain,
        });
        expect(error).not.toHaveProperty('cause');
        expect(
            JSON.stringify([String(error), error, info.mock.calls]),
        ).not.toContain(SECRET);
    });

    it.each([
        ['no account', '', { ok: true, value: SECRET }, GoogleFault.Off],
        [
            'no secret',
            'G-INVENTED1',
            { ok: false, reason: 'missing' },
            GoogleFault.Off,
        ],
        [
            'an unreadable secret',
            'G-INVENTED1',
            { ok: false, reason: 'unreadable' },
            GoogleFault.TryAgain,
        ],
    ])('is not sent with %s', async (_, measurementId, key, fault) => {
        readSettings.mockResolvedValue({ measurementId });
        readKey.mockResolvedValue(key);
        expect(readFault(await thrownBy())).toMatchObject({ fault });
        expect(send).not.toHaveBeenCalled();
    });

    it.each([
        ['another name', { ...EVENT, event: 'invented' }],
        ['no visitor', { ...EVENT, actor_id: '' }],
        ['an extra field', { ...EVENT, email: 'someone@example.test' }],
        [
            'no items',
            {
                ...EVENT,
                properties: {
                    ...EVENT.properties,
                    params: { ...EVENT.properties.params, items: [] },
                },
            },
        ],
        [
            'an amount as text',
            {
                ...EVENT,
                properties: {
                    ...EVENT.properties,
                    params: { ...EVENT.properties.params, value: '21.50' },
                },
            },
        ],
    ])('never leaves with %s', async (_, event) => {
        expect(readFault(await thrownBy(event))).toMatchObject({
            fault: GoogleFault.Wrong,
        });
        expect(send).not.toHaveBeenCalled();
    });

    it.each(['local', 'test', ''])(
        'is only in the log in the mode "%s"',
        async (mode) => {
            vi.stubEnv('SHOP_MODE', mode);
            await provider.track(EVENT);
            expect(send).not.toHaveBeenCalled();
            expect(info).toHaveBeenCalledOnce();
            expect(info.mock.calls[0]?.[0]).not.toContain(EVENT.actor_id);
        },
    );
});

describe('another error', () => {
    it('is no fault of Google', () => {
        expect(readFault(new Error('invented'))).toBeNull();
    });
});

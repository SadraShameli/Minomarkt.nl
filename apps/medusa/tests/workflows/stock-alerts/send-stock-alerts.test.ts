import type { MedusaContainer } from '@medusajs/framework/types';
import { makeDish } from '@minomarkt/medusa/tests/workflows/menu/examples';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { sendStockAlerts } from '~/workflows/stock-alerts/send-stock-alerts';

import { alertRow, InventedPeople, scopeWith } from './people';

const calls = vi.hoisted(() => ({
    queue: vi.fn(),
    openCatalogue: vi.fn(),
    readIn: vi.fn(),
    readSettings: vi.fn(),
}));

vi.mock('~/environment', () => ({
    readEnvironment: () => ({ PERSON_KEY: 'invented-person-key' }),
}));
vi.mock('~/lib/person-key', () => ({
    personKeys: () => ({ emailKey: 'invented-key' }),
}));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings: calls.readSettings,
}));
vi.mock('~/workflows/menu/read-catalogue', () => ({
    openCatalogue: calls.openCatalogue,
}));
vi.mock('~/workflows/messages/queue-message', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        MESSAGE_OFF: 'off',
        NO_MAIL_ROOM: 'no_mail_room',
        queueMessage: sdk.createStep(
            'queue-message',
            async (input: unknown) =>
                new sdk.StepResponse(await calls.queue(input)),
        ),
    };
});

let people: InventedPeople;
let scope: MedusaContainer;

function dishIs(availability: DishAvailability): void {
    calls.openCatalogue.mockResolvedValue(calls.readIn);
    calls.readIn.mockResolvedValue({
        dishes: [makeDish('dish', { availability })],
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    calls.readSettings.mockResolvedValue({
        kinds: { stock_alert_confirm: true },
    });
    calls.queue.mockResolvedValue({ id: 'msg_1' });
    dishIs(DishAvailability.Available);
    people = new InventedPeople();
    people.rows = [alertRow()];
    scope = scopeWith(people);
});

describe('a dish that is back', () => {
    it('is told once, also when it comes back twice', async () => {
        expect(await sendStockAlerts(scope, ['dish'])).toBe(1);
        expect(await sendStockAlerts(scope, ['dish'])).toBe(0);
        expect(calls.queue).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                kind: 'stock_alert_back',
                receiver: 'gast@example.test',
                values: expect.objectContaining({
                    dishAddress: '/gerecht/dish/',
                    stopAddress: expect.stringContaining(
                        '/voorraadmelding/?stop=stockal_1.',
                    ) as unknown,
                }) as unknown,
            }),
        );
        expect(people.rows[0]?.sent_at).toBeInstanceOf(Date);
    });

    it('is told again for a later wish, with another key', async () => {
        await sendStockAlerts(scope, ['dish']);
        people.rows = [
            alertRow({ confirmed_at: new Date('2027-02-05T12:00:00.000Z') }),
        ];
        await sendStockAlerts(scope, ['dish']);
        const keys = calls.queue.mock.calls.map(([{ key }]): unknown => key);
        expect(new Set(keys).size).toBe(2);
    });

    it('has its name in the language of each wish', async () => {
        people.rows = [
            alertRow(),
            alertRow({ id: 'stockal_2', language: 'pl' }),
        ];
        expect(await sendStockAlerts(scope, ['dish'])).toBe(2);
        expect(calls.openCatalogue).toHaveBeenCalledOnce();
        expect(calls.readIn.mock.calls).toEqual([['nl'], ['pl']]);
    });

    it('is told by the job when its event was lost', async () => {
        expect(await sendStockAlerts(scope)).toBe(1);
    });

    it.each([
        ['not confirmed', { confirmed_at: null }],
        ['stopped', { stopped_at: new Date() }],
        ['about another dish', { dish_id: 'other' }],
    ])('is not told for a wish that is %s', async (_name, changes) => {
        people.rows = [alertRow(changes)];
        expect(await sendStockAlerts(scope, ['dish'])).toBe(0);
        expect(calls.queue).not.toHaveBeenCalled();
    });

    it.each([
        DishAvailability.SoldOut,
        DishAvailability.PreorderFull,
        DishAvailability.NoPrice,
    ])('is not told while it is %s', async (availability) => {
        dishIs(availability);
        expect(await sendStockAlerts(scope, ['dish'])).toBe(0);
        expect(people.rows[0]?.sent_at).toBeNull();
    });
});

describe('a stock alert that cannot go out', () => {
    it.each([
        ['its mail is off', 'off'],
        ['the month has no room', 'no_mail_room'],
    ])('waits while %s', async (_name, answer) => {
        calls.queue.mockResolvedValue(answer);
        expect(await sendStockAlerts(scope, ['dish'])).toBe(0);
        expect(people.rows[0]).toMatchObject({
            sent_at: null,
            stopped_at: null,
        });
        calls.queue.mockResolvedValue({ id: 'msg_1' });
        expect(await sendStockAlerts(scope)).toBe(1);
    });

    it('ends for an address that cannot be used', async () => {
        calls.queue.mockResolvedValue('no_address');
        expect(await sendStockAlerts(scope, ['dish'])).toBe(0);
        expect(people.rows[0]?.stopped_at).toBeInstanceOf(Date);
    });

    it('is not looked at while the function is off', async () => {
        calls.readSettings.mockResolvedValue({
            kinds: { stock_alert_confirm: false },
        });
        expect(await sendStockAlerts(scope)).toBe(0);
        expect(calls.openCatalogue).not.toHaveBeenCalled();
    });
});

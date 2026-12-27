import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer, Modules } from '@medusajs/framework/utils';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';
import { beforeEach, expect, it, vi } from 'vitest';

import { PEOPLE_MODULE } from '~/modules/people/index';
import { askStockAlert } from '~/workflows/menu/ask-stock-alert';

import { makeDish } from './examples';

const calls = vi.hoisted(() => ({
    countAttempt: vi.fn(),
    createStockAlerts: vi.fn(),
    deleteOneTimeLinks: vi.fn(),
    deleteStockAlerts: vi.fn(),
    giveBackAttempt: vi.fn(),
    hasMonthRoom: vi.fn(),
    listStockAlerts: vi.fn(),
    makeLink: vi.fn(),
    queueMessage: vi.fn(),
    readCatalogue: vi.fn(),
    readSettings: vi.fn(),
    updateStockAlerts: vi.fn(),
}));

vi.mock('~/api/limits/count', () => ({
    countAttempt: calls.countAttempt,
    giveBackAttempt: calls.giveBackAttempt,
}));
vi.mock('~/lib/person-key', () => ({
    personKeys: () => ({ emailKey: 'invented-key' }),
}));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings: calls.readSettings,
}));
vi.mock('~/workflows/menu/read-catalogue', () => ({
    readCatalogue: calls.readCatalogue,
}));
vi.mock('~/workflows/messages/tell-mail-limit', () => ({
    hasMonthRoom: calls.hasMonthRoom,
}));
vi.mock('~/workflows/messages/queue-message', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        queueMessage: sdk.createStep('queue-message', async (message) => {
            await calls.queueMessage(message);
            return new sdk.StepResponse(null);
        }),
    };
});

const EMAIL = 'gast@example.test';
const MOMENT = new Date('2027-01-05T12:00:00.000Z');
const KNOWN = {
    confirmed_at: null,
    language: 'nl',
    id: 'alert',
    sent_at: null,
    stopped_at: null,
};

let scope: MedusaContainer;

function ask(language: Locale = Locale.Dutch) {
    return askStockAlert(scope).run({
        input: { dishId: 'dish', email: 'Gast@Example.test', language },
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    scope = createMedusaContainer();
    scope.register(PEOPLE_MODULE, asValue(calls));
    scope.register(
        Modules.LOCKING,
        asValue({ execute: (_: string, work: () => unknown) => work() }),
    );
    calls.countAttempt.mockResolvedValue({ allowed: true, waitSeconds: 0 });
    calls.hasMonthRoom.mockResolvedValue(true);
    calls.readSettings.mockResolvedValue({
        kinds: { stock_alert_confirm: true },
    });
    calls.readCatalogue.mockResolvedValue({
        dishes: [makeDish('dish', { availability: DishAvailability.SoldOut })],
    });
    calls.listStockAlerts.mockResolvedValue([]);
    calls.createStockAlerts.mockResolvedValue({ id: 'alert' });
    calls.makeLink.mockResolvedValue({
        code: 'invented code',
        expiresAt: MOMENT,
        id: 'link',
    });
});

it('keeps the wish and sends the mail with the link', async () => {
    await ask();
    expect(calls.createStockAlerts).toHaveBeenCalledExactlyOnceWith({
        dish_id: 'dish',
        email: EMAIL,
        language: 'nl',
    });
    expect(calls.queueMessage).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
            key: 'account:stock_alert_confirm:link',
            receiver: EMAIL,
            subject: { id: 'alert', type: 'stock_alert' },
            values: expect.objectContaining({
                address: '/voorraadmelding/?code=invented+code',
            }) as unknown,
        }),
    );
});

it('keeps the same wish once and mails until it is confirmed', async () => {
    calls.listStockAlerts.mockResolvedValue([KNOWN]);
    await ask();
    expect(calls.createStockAlerts).not.toHaveBeenCalled();
    expect(calls.queueMessage).toHaveBeenCalledOnce();
});

it('follows the language in which it was asked last', async () => {
    calls.listStockAlerts.mockResolvedValue([KNOWN]);
    await ask(Locale.Polish);
    expect(calls.updateStockAlerts).toHaveBeenCalledExactlyOnceWith({
        id: KNOWN.id,
        language: 'pl',
    });
    expect(calls.queueMessage).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ language: 'pl' }),
    );
});

it('sends nothing for a wish that is confirmed', async () => {
    calls.listStockAlerts.mockResolvedValue([
        { ...KNOWN, confirmed_at: MOMENT },
    ]);
    await ask();
    expect(calls.countAttempt).not.toHaveBeenCalled();
    expect(calls.makeLink).not.toHaveBeenCalled();
    expect(calls.queueMessage).not.toHaveBeenCalled();
});

it('mails one address at most as often as the newsletter does', async () => {
    calls.countAttempt.mockResolvedValue({ allowed: false, waitSeconds: 60 });
    await ask();
    expect(calls.countAttempt).toHaveBeenCalledExactlyOnceWith(
        'newsletter_invite',
        `stock_alert|${EMAIL}`,
    );
    expect(calls.createStockAlerts).toHaveBeenCalledOnce();
    expect(calls.makeLink).not.toHaveBeenCalled();
    expect(calls.queueMessage).not.toHaveBeenCalled();
});

it('keeps the wish without a mail when the month is used up', async () => {
    calls.hasMonthRoom.mockResolvedValue(false);
    await ask();
    expect(calls.createStockAlerts).toHaveBeenCalledOnce();
    expect(calls.countAttempt).not.toHaveBeenCalled();
    expect(calls.queueMessage).not.toHaveBeenCalled();
});

it('asks again after the alert was sent or stopped', async () => {
    calls.listStockAlerts.mockResolvedValue([
        { ...KNOWN, confirmed_at: MOMENT, sent_at: MOMENT },
    ]);
    await ask();
    expect(calls.updateStockAlerts).toHaveBeenCalledExactlyOnceWith(KNOWN);
    expect(calls.queueMessage).toHaveBeenCalledOnce();
});

it('leaves nothing behind when the mail cannot be queued', async () => {
    calls.queueMessage.mockRejectedValue(new Error('no database'));
    await expect(ask()).rejects.toThrow();
    expect(calls.deleteOneTimeLinks).toHaveBeenCalledWith('link');
    expect(calls.deleteStockAlerts).toHaveBeenCalledWith('alert');
    expect(calls.giveBackAttempt).toHaveBeenCalledExactlyOnceWith(
        'newsletter_invite',
        `stock_alert|${EMAIL}`,
    );
});

it('refuses while its mail is off', async () => {
    calls.readSettings.mockResolvedValue({
        kinds: { stock_alert_confirm: false },
    });
    await expect(ask()).rejects.toMatchObject({ code: 'shop:message_off' });
    expect(calls.createStockAlerts).not.toHaveBeenCalled();
});

it('refuses a dish that can be ordered or is not there', async () => {
    calls.readCatalogue.mockResolvedValue({ dishes: [makeDish('dish')] });
    await expect(ask()).rejects.toMatchObject({ code: 'shop:not_found' });
    calls.readCatalogue.mockResolvedValue({ dishes: [] });
    await expect(ask()).rejects.toMatchObject({ code: 'shop:not_found' });
});

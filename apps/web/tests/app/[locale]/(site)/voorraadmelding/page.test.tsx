import { ProblemCode } from '@minomarkt/shared/problems';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AlertAct } from '~/app/[locale]/(site)/voorraadmelding/alert-link';
import StockAlertPage from '~/app/[locale]/(site)/voorraadmelding/page';

const { notFound, readSettings } = vi.hoisted(() => ({
    notFound: vi.fn(() => {
        throw new Error('Not found');
    }),
    readSettings: vi.fn(),
}));

vi.mock('next/navigation', () => ({ notFound }));
vi.mock('~/server/shop', () => ({
    confirmStockAlert: vi.fn(),
    readSettings,
    stopStockAlert: vi.fn(),
}));

const LINK = { act: AlertAct.Confirm, code: 'invented-code' };

function open() {
    return StockAlertPage({
        params: Promise.resolve({ locale: 'nl' }),
        searchParams: Promise.resolve(LINK),
    });
}

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('the page behind the link in the stock mail', () => {
    it.each([
        ['is on', { messages: { stockAlertConfirm: true } }],
        ['gives no answer', { code: ProblemCode.Busy, values: {} }],
    ])('shows the button when the shop %s', async (_name, settings) => {
        readSettings.mockResolvedValue(settings);
        render(await open());
        expect(
            screen.getByRole('button', { name: 'Bevestigen' }),
        ).toBeDefined();
    });

    it('is not there when stock mails are off', async () => {
        readSettings.mockResolvedValue({
            messages: { stockAlertConfirm: false },
        });
        await expect(open()).rejects.toThrow('Not found');
    });
});

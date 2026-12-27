import { ProblemCode } from '@minomarkt/shared/problems';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AlertAct } from '~/app/[locale]/(site)/voorraadmelding/alert-link';
import { AlertNotice } from '~/app/[locale]/(site)/voorraadmelding/alert-notice';

const { confirmStockAlert, stopStockAlert } = vi.hoisted(() => ({
    confirmStockAlert: vi.fn(),
    stopStockAlert: vi.fn(),
}));

vi.mock('~/server/shop', () => ({ confirmStockAlert, stopStockAlert }));

const code = 'invented-code';

afterEach(() => {
    cleanup();
    vi.resetAllMocks();
});

describe('the page of a stock alert', () => {
    it.each([
        [AlertAct.Confirm, 'Bevestigen', confirmStockAlert, stopStockAlert],
        [AlertAct.Stop, 'Afmelden', stopStockAlert, confirmStockAlert],
    ])('does one thing after the button: %s', async (act, name, own, other) => {
        own.mockResolvedValue({ received: true });
        render(<AlertNotice link={{ act, code }} />);
        expect(own).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name }));
        await screen.findByRole('link', { name: 'Terug naar de homepagina' });
        expect(own).toHaveBeenCalledExactlyOnceWith({ code });
        expect(other).not.toHaveBeenCalled();
    });

    it('says that a link has ended', async () => {
        confirmStockAlert.mockResolvedValue({
            code: ProblemCode.LinkExpired,
            values: {},
        });
        render(<AlertNotice link={{ act: AlertAct.Confirm, code }} />);
        fireEvent.click(screen.getByRole('button', { name: 'Bevestigen' }));
        expect(
            await screen.findByRole('heading', {
                name: 'Bevestigen niet gelukt',
            }),
        ).toBeDefined();
    });
});

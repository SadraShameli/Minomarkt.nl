import { ProblemCode } from '@minomarkt/shared/problems';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConfirmForm } from '~/app/[locale]/(site)/winkelmail/confirm-form';

const { confirmMailbox } = vi.hoisted(() => ({ confirmMailbox: vi.fn() }));

vi.mock('~/server/shop', () => ({ confirmMailbox }));

afterEach(() => {
    cleanup();
    vi.resetAllMocks();
});

describe('confirming the mailbox of the shop', () => {
    it('confirms only after the button', async () => {
        confirmMailbox.mockResolvedValue({ received: true });
        render(<ConfirmForm code="invented-code" />);
        expect(confirmMailbox).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button'));
        expect(
            await screen.findByRole('heading', { level: 1, name: 'Gelukt' }),
        ).toBeDefined();
        expect(confirmMailbox).toHaveBeenCalledExactlyOnceWith({
            code: 'invented-code',
        });
    });

    it('says that a link has ended', async () => {
        confirmMailbox.mockResolvedValue({
            code: ProblemCode.LinkExpired,
            values: {},
        });
        render(<ConfirmForm code="invented-code" />);
        fireEvent.click(screen.getByRole('button'));
        expect((await screen.findByRole('alert')).textContent).toContain(
            'werkt niet meer',
        );
    });
});

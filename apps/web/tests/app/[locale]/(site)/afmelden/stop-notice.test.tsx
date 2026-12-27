import { ProblemCode } from '@minomarkt/shared/problems';
import { RefusalKind } from '@minomarkt/shared/values/people';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    StopNotice,
    WrongStopLink,
} from '~/app/[locale]/(site)/afmelden/stop-notice';

const { sendRefusal } = vi.hoisted(() => ({ sendRefusal: vi.fn() }));

vi.mock('~/server/shop', () => ({ sendRefusal }));

const LINK = { key: 'invented-key', kind: RefusalKind.Review } as const;

function press(): void {
    fireEvent.click(screen.getByRole('button', { name: 'Afmelden' }));
}

afterEach(() => {
    cleanup();
    vi.resetAllMocks();
});

describe('the stop page', () => {
    it.each([RefusalKind.Review, RefusalKind.Reminder] as const)(
        'stops only a %s, and only after the button',
        async (kind) => {
            sendRefusal.mockResolvedValue({ received: true });
            render(<StopNotice link={{ ...LINK, kind }} />);
            expect(sendRefusal).not.toHaveBeenCalled();
            press();
            expect(
                await screen.findByRole('heading', {
                    name: 'Je bent afgemeld',
                }),
            ).toBeDefined();
            expect(sendRefusal).toHaveBeenCalledExactlyOnceWith({
                ...LINK,
                kind,
            });
        },
    );

    it('says that a link does not work', async () => {
        sendRefusal.mockResolvedValue({
            code: ProblemCode.NotFound,
            values: {},
        });
        render(<StopNotice link={LINK} />);
        press();
        expect(
            await screen.findByRole('heading', {
                name: 'Afmelden niet gelukt',
            }),
        ).toBeDefined();
    });

    it('can be tried again when the shop is busy', async () => {
        sendRefusal.mockResolvedValue({ code: ProblemCode.Busy, values: {} });
        render(<StopNotice link={LINK} />);
        press();
        expect((await screen.findByRole('alert')).textContent).toContain(
            'Probeer het opnieuw',
        );
        expect(screen.getByRole('button', { name: 'Afmelden' })).toBeDefined();
    });

    it('has no button without a key', () => {
        render(<WrongStopLink />);
        expect(screen.queryByRole('button', { name: 'Afmelden' })).toBeNull();
    });
});

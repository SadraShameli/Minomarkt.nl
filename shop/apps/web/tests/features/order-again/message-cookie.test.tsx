import { render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { messageCookie } from '~/features/order-again/message-cookie';
import { OrderAgainMessages } from '~/features/order-again/order-again-messages';

const { showMessage } = vi.hoisted(() => ({ showMessage: vi.fn() }));

vi.mock('~/components/messages', () => ({ showMessage }));

const TEXTS = ['"PROEF" is vervallen; € 2,50 minder korting.', 'Tweede zin.'];

function arrive(value: string): void {
    document.cookie = `mino_messages=${encodeURIComponent(value)}; Path=/`;
}

beforeEach(() => {
    document.cookie = 'mino_messages=; Max-Age=0; Path=/';
});

afterEach(() => {
    vi.resetAllMocks();
});

it('shows every sentence of the server once', () => {
    arrive(messageCookie(TEXTS)?.value ?? '');
    render(<OrderAgainMessages />);
    render(<OrderAgainMessages />);
    expect(showMessage.mock.calls).toEqual(
        TEXTS.map((text) => [
            { kind: 'info', source: 'page', stays: true, text },
        ]),
    );
    expect(document.cookie).not.toContain('mino_messages');
});

it.each(['', 'geen json', '{"text":"x"}', '[1]'])(
    'shows nothing for the broken value "%s"',
    (value) => {
        arrive(value);
        render(<OrderAgainMessages />);
        expect(showMessage).not.toHaveBeenCalled();
    },
);

it('fits in a cookie and keeps the first sentences', () => {
    expect(messageCookie([])).toBeNull();
    const many = Array.from({ length: 40 }, (_, place) =>
        `${place} ${'€'.repeat(20)}`,
    );
    const value = messageCookie(many)?.value ?? '';
    expect(encodeURIComponent(value).length).toBeLessThanOrEqual(3000);
    expect(JSON.parse(value)).toEqual(
        many.slice(0, JSON.parse(value).length),
    );
});

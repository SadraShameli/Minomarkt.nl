import { clearCookies, setCookies } from '@minomarkt/web/tests/cookies';
import { render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { ArrivedMessages } from '~/components/messages/arrived-messages';

const { showMessage } = vi.hoisted(() => ({ showMessage: vi.fn() }));

vi.mock('~/components/messages', () => ({
    MessageSource: { Page: 'page' },
    showMessage,
}));

const MESSAGES = [
    { kind: 'info', text: '"PROEF" is vervallen; €2,50 minder korting.' },
    { kind: 'error', text: 'Tweede zin.' },
] as const;

function arrive(value: string): void {
    setCookies(`mino_messages=${encodeURIComponent(value)}`);
}

beforeEach(() => {
    clearCookies();
});

afterEach(() => {
    vi.resetAllMocks();
});

it('shows every message once', () => {
    arrive(JSON.stringify(MESSAGES));
    render(<ArrivedMessages />);
    render(<ArrivedMessages />);
    expect(showMessage.mock.calls).toEqual(
        MESSAGES.map((message) => [
            { ...message, source: 'page', stays: true },
        ]),
    );
    expect(document.cookie).not.toContain('mino_messages');
});

it.each(['', 'geen json', '{"text":"x"}', '[1]'])(
    'shows nothing for the broken value "%s"',
    (value) => {
        arrive(value);
        render(<ArrivedMessages />);
        expect(showMessage).not.toHaveBeenCalled();
    },
);

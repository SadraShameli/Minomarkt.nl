import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { List } from '~/components/page/list';
import { ListBar } from '~/components/page/list-bar';

const { replaceMessages } = vi.hoisted(() => ({ replaceMessages: vi.fn() }));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock('~/components/messages', () => ({
    MessageSource: { List: 'list' },
    MessageType: { Error: 'error' },
    replaceMessages,
}));

afterEach(() => {
    cleanup();
    replaceMessages.mockReset();
});

it('keeps the old list when the shop cannot read the new one', () => {
    const { rerender } = render(<List>Tien artikelen</List>);
    window.history.replaceState(null, '', '/kennisbank/?_kb_category=koken');
    rerender(<List hasFailed>Niets</List>);
    expect(screen.getByText('Tien artikelen')).toBeTruthy();
    expect(screen.queryByText('Niets')).toBeNull();
});

it('says that the list could not be read', () => {
    render(<List hasFailed>Niets</List>);
    expect(replaceMessages).toHaveBeenCalledWith('list', [
        {
            kind: 'error',
            text: 'De lijst kon niet worden geladen. Probeer het zo nog eens.',
        },
    ]);
});

it('cannot choose what gives nothing', () => {
    render(
        <List>
            <ListBar
                choices={{
                    items: [
                        {
                            isActive: false,
                            isAvailable: false,
                            label: 'Winkel',
                            url: '/kennisbank/?_kb_category=winkel',
                            value: 'winkel',
                        },
                    ],
                    label: 'Onderwerp',
                    parameter: '_kb_category',
                }}
                url="/kennisbank/"
            />
        </List>,
    );
    const choice = screen.getByRole('link', { name: 'Winkel' });
    expect(choice.getAttribute('aria-disabled')).toBe('true');
    expect(choice.hasAttribute('href')).toBe(false);
});

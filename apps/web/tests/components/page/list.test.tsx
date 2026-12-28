import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { List, ListStep, useList } from '~/components/page/list';
import { ListBar } from '~/components/page/list-bar';

const { replaceMessages } = vi.hoisted(() => ({ replaceMessages: vi.fn() }));

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('~/components/messages', () => ({
    MessageSource: { List: 'list' },
    MessageType: { Error: 'error' },
    replaceMessages,
}));

afterEach(() => {
    cleanup();
    replaceMessages.mockReset();
    router.push.mockReset();
    window.history.replaceState(null, '', '/');
});

it('keeps the old list when the shop cannot read the new one', () => {
    const { rerender } = render(<List>Tien artikelen</List>);
    window.history.replaceState(null, '', '/kennisbank/?onderwerp=koken');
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
                            url: '/kennisbank/?onderwerp=winkel',
                            value: 'winkel',
                        },
                    ],
                    label: 'Onderwerp',
                    parameter: 'onderwerp',
                }}
                url="/kennisbank/"
            />
        </List>,
    );
    const choice = screen.getByRole('link', { name: 'Winkel' });
    expect(choice.getAttribute('aria-disabled')).toBe('true');
    expect(choice.hasAttribute('href')).toBe(false);
});

describe('a list that the browser answers itself', () => {
    function Mover({ to }: { readonly to: string }) {
        const { asked, isWaiting, move } = useList();
        return (
            <button onClick={() => move(to, ListStep.New)} type="button">
                {isWaiting ? `wacht op ${asked}` : 'klaar'}
            </button>
        );
    }

    it('writes the address without asking the server for the page', () => {
        window.history.replaceState(null, '', '/producten/');
        const steps = window.history.length;
        render(
            <List answeredHere={{ waitsFor: null }}>
                <Mover to="/producten/?pagina=2" />
            </List>,
        );
        fireEvent.click(screen.getByRole('button'));
        expect(window.location.search).toBe('?pagina=2');
        expect(window.history.length).toBe(steps + 1);
        expect(router.push).not.toHaveBeenCalled();
    });

    it('opens another page as always', () => {
        window.history.replaceState(null, '', '/producten/');
        render(
            <List answeredHere={{ waitsFor: null }}>
                <Mover to="/categorie/pizza/" />
            </List>,
        );
        fireEvent.click(screen.getByRole('button'));
        expect(router.push).toHaveBeenCalledWith('/categorie/pizza/', {
            scroll: false,
        });
    });

    it('waits for the address without an answer', () => {
        render(
            <List answeredHere={{ waitsFor: '/producten/?zoek=kip' }}>
                <Mover to="/producten/" />
            </List>,
        );
        expect(screen.getByRole('button').textContent).toBe(
            'wacht op /producten/?zoek=kip',
        );
    });

    it('goes back to where the visitor stood after the back button', () => {
        const list = (waitsFor: string | null, hasFailed = false) => (
            <List answeredHere={{ waitsFor }} hasFailed={hasFailed}>
                <Mover to="/producten/?zoek=qq" />
            </List>
        );
        window.history.replaceState(null, '', '/producten/');
        const { rerender } = render(list(null));
        window.history.replaceState(null, '', '/producten/?zoek=zzz');
        rerender(list('/producten/?zoek=zzz'));
        rerender(list(null));
        window.history.replaceState(null, '', '/producten/');
        rerender(list(null));
        act(() => {
            fireEvent.click(screen.getByRole('button'));
            rerender(list('/producten/?zoek=qq'));
        });
        expect(window.location.search).toBe('?zoek=qq');
        rerender(list(null, true));
        expect(window.location.search).toBe('');
    });

    it('goes back to the last good address when an answer fails', () => {
        window.history.replaceState(null, '', '/producten/');
        const { rerender } = render(
            <List answeredHere={{ waitsFor: null }}>Tien gerechten</List>,
        );
        window.history.replaceState(null, '', '/producten/?zoek=kip');
        rerender(
            <List answeredHere={{ waitsFor: '/producten/?zoek=kip' }}>
                Tien gerechten
            </List>,
        );
        rerender(
            <List answeredHere={{ waitsFor: null }} hasFailed>
                Niets
            </List>,
        );
        expect(window.location.search).toBe('');
        expect(screen.getByText('Tien gerechten')).toBeTruthy();
    });
});

import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ConsentNotice } from '~/features/consent/notice/cards';

const { place } = vi.hoisted(() => ({
    place: { isAside: false, isBesideOrder: false, isShown: true },
}));

vi.mock('~/features/consent/notice/use-place', () => ({
    isWindowOpen: () => false,
    usePlace: () => place,
}));
vi.mock('~/lib/press-guard', () => ({ holdPress: () => () => undefined }));

const onClose = vi.fn();
const onSave = vi.fn();

function show(present: Parameters<typeof ConsentNotice>[0]['present'] = null) {
    render(
        <ConsentNotice
            isCookieDrawn={false}
            onClose={onClose}
            onSave={onSave}
            policyAddress="/cookiebeleid/"
            present={present}
        />,
    );
}

function openCard(): HTMLElement {
    const card = document.querySelector<HTMLElement>('[data-current]');
    if (!card) {
        throw new Error('No card is shown');
    }
    return card;
}

function press(name: string): void {
    const button = [...openCard().querySelectorAll('button')].find(
        (candidate) =>
            candidate.getAttribute('aria-label') === name ||
            candidate.textContent === name,
    );
    if (!button) {
        throw new Error(`This card has no button "${name}"`);
    }
    fireEvent.click(button);
}

function title(): string | null | undefined {
    return openCard().querySelector('h2')?.textContent;
}

function pressedAnswer(): string | undefined {
    return openCard().querySelector('[aria-pressed="true"]')?.textContent;
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
        'matchMedia',
        vi.fn(() => ({
            addEventListener: vi.fn(),
            matches: false,
            removeEventListener: vi.fn(),
        })),
    );
});

describe('the first card', () => {
    it('says what runs in short paragraphs, none the largest text', () => {
        show();
        const texts = [...openCard().querySelectorAll('p')].map(
            ({ textContent }) => textContent,
        );
        expect(texts).toEqual([
            'Google Analytics en de herkomst van bestellingen lopen tot je weigert.',
            'Andere statistieken en marketing starten pas na je ja.',
            'Cloudflare meet wel meteen, zonder cookies. Wijzigen kan altijd.',
        ]);
    });

    it('refuses and accepts in one click, with the same look', () => {
        show();
        const refuse = screen.getByText('Weiger');
        const accept = screen.getByText('Accepteren');
        expect(refuse.className).toBe(accept.className);
        fireEvent.click(refuse);
        fireEvent.click(accept);
        expect(onSave.mock.calls).toEqual([
            [{ marketing: false, statistics: false }],
            [{ marketing: true, statistics: true }],
        ]);
    });

    it('cannot be closed without a choice', () => {
        show();
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(screen.queryByLabelText('Sluiten')).toBeNull();
        expect(onClose).not.toHaveBeenCalled();
    });
});

describe('choosing per kind', () => {
    it('has Aan chosen beforehand and goes on with every answer', () => {
        show();
        press('Kies per soort');
        expect(title()).toBe('Functioneel');
        press('Verder');
        expect(title()).toBe('Statistieken');
        expect(pressedAnswer()).toBe('Aan');

        press('Aan');
        expect(title()).toBe('Marketing');
        expect(onSave).not.toHaveBeenCalled();
        press('Uit');
        expect(onSave).toHaveBeenCalledExactlyOnceWith({
            marketing: false,
            statistics: true,
        });
    });

    it('saves both as on when nobody changes them', () => {
        show();
        press('Kies per soort');
        press('Verder');
        press('Verder');
        expect(title()).toBe('Marketing');
        expect(onSave).not.toHaveBeenCalled();
        press('Keuze bewaren');
        expect(onSave).toHaveBeenCalledExactlyOnceWith({
            marketing: true,
            statistics: true,
        });
    });

    it('moves the focus to the title of each card', () => {
        show();
        press('Kies per soort');
        expect(document.activeElement?.textContent).toBe('Functioneel');
        press('Vorige');
        expect(document.activeElement?.textContent).toBe(
            'Wij gebruiken cookies',
        );
    });

    it('goes back to the first card with Escape and forgets answers', () => {
        show();
        press('Kies per soort');
        press('Verder');
        press('Uit');
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(title()).toBe('Wij gebruiken cookies');
        press('Kies per soort');
        press('Verder');
        expect(pressedAnswer()).toBe('Aan');
    });
});

describe('a notice that is opened by hand', () => {
    it('shows the present choice and closes without a change', () => {
        show({ marketing: false, statistics: true });
        expect(title()).toBe('Je keuze');
        expect(document.activeElement?.textContent).toBe('Je keuze');
        expect(openCard().textContent).toContain(
            'Statistieken staan aan, marketing staat uit.',
        );
        press('Sluiten');
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(onClose).toHaveBeenCalledTimes(2);
        expect(onSave).not.toHaveBeenCalled();
    });
});

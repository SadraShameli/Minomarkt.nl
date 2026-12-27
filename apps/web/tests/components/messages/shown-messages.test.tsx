import { act, fireEvent, render, screen } from '@testing-library/react';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    askToReload,
    replaceMessages,
    showMessage,
    showMissingPart,
    Toaster,
} from '~/components/messages/shown-messages';

const SAVED = { kind: 'success', text: 'Opgeslagen.' } as const;
const MISSING = 'Dit onderdeel kon niet worden geladen.';
const FAILED = { kind: 'error', text: 'Er ging iets mis.' } as const;

function pass(milliseconds: number): void {
    act(() => {
        vi.advanceTimersByTime(milliseconds);
    });
}

function shown(): (null | string)[] {
    return [
        ...document.querySelectorAll(
            '[data-sonner-toast][data-removed="false"]',
        ),
    ].map((message) => message.querySelector('p')?.textContent ?? null);
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', () => ({
        addEventListener: vi.fn(),
        matches: false,
    }));
    render(<Toaster />);
});

afterEach(() => {
    toast.dismiss();
    pass(1000);
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('a message', () => {
    it('stands in a place that is read out', () => {
        showMessage(SAVED);
        pass(100);
        const place = screen.getByRole('region', { name: 'Meldingen' });
        expect(place.getAttribute('aria-live')).toBe('polite');
        expect(place.textContent).toContain(SAVED.text);
    });

    it('leaves after 6 seconds, but an error stays', () => {
        showMessage(FAILED);
        showMessage(SAVED);
        pass(5000);
        expect(shown()).toEqual([SAVED.text, FAILED.text]);
        pass(2000);
        expect(shown()).toEqual([FAILED.text]);
        pass(60_000);
        expect(shown()).toEqual([FAILED.text]);
    });

    it('leaves after 4 seconds on a phone, unless it can be undone', () => {
        vi.stubGlobal('matchMedia', () => ({ matches: true }));
        showMessage({
            kind: 'success',
            text: 'Pizza verwijderd',
            undo: { key: 'a', run: vi.fn() },
        });
        showMessage(SAVED);
        pass(5000);
        expect(shown()).toEqual(['Pizza verwijderd']);
    });

    it('waits while somebody reads it', () => {
        showMessage(SAVED);
        pass(100);
        const list = document.querySelector('[data-sonner-toaster]');
        if (!list) {
            throw new Error('No message is shown');
        }
        fireEvent.mouseEnter(list);
        pass(60_000);
        expect(shown()).toEqual([SAVED.text]);
        fireEvent.mouseLeave(list);
        pass(7000);
        expect(shown()).toEqual([]);
    });

    it('stays when it asks for it, and closes with its button', () => {
        showMessage({ kind: 'info', stays: true, text: 'Let op.' });
        pass(60_000);
        expect(shown()).toEqual(['Let op.']);
        fireEvent.click(screen.getByRole('button', { name: 'Sluiten' }));
        pass(1000);
        expect(shown()).toEqual([]);
    });

    it('is shown once, in front, when it comes twice', () => {
        showMessage(FAILED);
        showMessage({ kind: 'info', stays: true, text: 'Let op.' });
        pass(100);
        showMessage(FAILED);
        pass(1000);
        expect(shown()).toEqual([FAILED.text, 'Let op.']);
    });

    it('leads to its link', () => {
        showMessage({
            ...SAVED,
            link: { address: '/winkelmandje/', text: 'Winkelmandje bekijken' },
        });
        pass(100);
        expect(
            screen
                .getByRole('link', { name: 'Winkelmandje bekijken' })
                .getAttribute('href'),
        ).toBe('/winkelmandje/');
    });

    it('undoes and closes', () => {
        const run = vi.fn();
        showMessage({ ...SAVED, undo: { key: 'a', run } });
        pass(100);
        fireEvent.click(screen.getByRole('button', { name: 'Ongedaan maken' }));
        pass(1000);
        expect(run).toHaveBeenCalledOnce();
        expect(shown()).toEqual([]);
    });
});

describe('messages of one source', () => {
    it('are replaced without touching the others', () => {
        const kept = { kind: 'error', text: 'Blijft.' } as const;
        showMessage({ ...kept, source: 'cart' });
        showMessage({ ...FAILED, source: 'cart' });
        showMessage({ kind: 'error', source: 'form', text: 'Formulier.' });
        pass(100);
        replaceMessages('cart', [kept, { kind: 'error', text: 'Nieuw.' }]);
        pass(1000);
        expect(shown()).toEqual(['Nieuw.', 'Formulier.', 'Blijft.']);
    });

    it('show an error that comes back while it is leaving', () => {
        replaceMessages('checkout', [FAILED]);
        pass(100);
        replaceMessages('checkout', []);
        pass(100);
        replaceMessages('checkout', [FAILED]);
        pass(1000);
        expect(shown()).toEqual([FAILED.text]);
    });
});

describe('a missing part', () => {
    it('is named once at a time, and again after closing', () => {
        showMissingPart();
        showMissingPart();
        pass(100);
        expect(shown()).toEqual([MISSING]);
        fireEvent.click(screen.getByRole('button', { name: 'Sluiten' }));
        pass(1000);
        expect(shown()).toEqual([]);
        showMissingPart();
        pass(100);
        expect(shown()).toEqual([MISSING]);
    });

    it.each([
        ['reloads at once when nothing is typed', null, 1],
        ['asks first when a form is filled in', document.body, 0],
    ])('%s', (_name, typed, reloads) => {
        const reload = vi
            .spyOn(window.location, 'reload')
            .mockImplementation(() => undefined);
        showMissingPart();
        pass(100);
        const again = screen.getByRole('button', { name: 'Pagina vernieuwen' });
        const find = vi
            .spyOn(document, 'querySelector')
            .mockReturnValueOnce(typed);
        fireEvent.click(again);
        find.mockRestore();
        pass(1000);
        expect(reload).toHaveBeenCalledTimes(reloads);
        if (typed !== null) {
            expect(shown()).toEqual([
                'Wat je hebt ingevuld, ben je dan kwijt.',
            ]);
            fireEvent.click(
                screen.getByRole('button', { name: 'Toch vernieuwen' }),
            );
            expect(reload).toHaveBeenCalledOnce();
        }
        reload.mockRestore();
    });
});

it('asks twice before a changed choice is lost', () => {
    const reload = vi
        .spyOn(window.location, 'reload')
        .mockImplementation(() => undefined);
    askToReload('Je was intussen uitgelogd.', () => false);
    askToReload('Je was intussen uitgelogd.', () => false);
    pass(100);
    expect(shown()).toEqual(['Je was intussen uitgelogd.']);
    fireEvent.click(screen.getByRole('button', { name: 'Pagina vernieuwen' }));
    pass(1000);
    expect(reload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Toch vernieuwen' }));
    expect(reload).toHaveBeenCalledOnce();
    reload.mockRestore();
});

it('reloads at once when the form kept what was typed', () => {
    const reload = vi
        .spyOn(window.location, 'reload')
        .mockImplementation(() => undefined);
    const keepTyped = vi.fn(() => true);
    askToReload('Je was intussen uitgelogd.', keepTyped);
    pass(100);
    expect(keepTyped).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Pagina vernieuwen' }));
    expect(keepTyped).toHaveBeenCalledOnce();
    expect(reload).toHaveBeenCalledOnce();
    reload.mockRestore();
});

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { SearchField } from '~/features/search/search-field';

const { showMissingPart, suggestions } = vi.hoisted(() => ({
    showMissingPart: vi.fn(),
    suggestions: { fails: false },
}));

vi.mock('~/components/messages', () => ({ showMissingPart }));
vi.mock('~/features/search/search-suggestions', () => ({
    get SearchSuggestions() {
        if (suggestions.fails) {
            throw new Error('Not loaded');
        }
        return ({
            hasFocus,
            startWord,
        }: {
            hasFocus: boolean;
            startWord: string;
        }) => <p>{`${startWord} ${hasFocus ? 'with' : 'without'} focus`}</p>;
    },
}));

const usual = {
    emptyText: 'Niets gevonden',
    label: 'Zoek een gerecht',
    list: null,
    look: 'page',
    prices: {},
} as const;

const report = vi.fn();

beforeEach(() => {
    report.mockReset();
    vi.stubGlobal('reportError', report);
    suggestions.fails = false;
    showMissingPart.mockReset();
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

it('is a plain field for the search page without scripts', () => {
    const page = renderToString(<SearchField {...usual} />);
    expect(page).toContain('name="zoek"');
    expect(page).toContain('placeholder="Zoek een gerecht"');
});

it('loads the suggestions when someone comes near', async () => {
    render(<SearchField {...usual} />);
    const field = screen.getByLabelText('Zoek een gerecht');
    fireEvent.change(field, { target: { value: 'kip' } });
    expect(screen.queryByText(/focus/)).toBeNull();
    fireEvent.pointerEnter(field);
    await expect(screen.findByText('kip without focus')).resolves.toBeDefined();
});

it('keeps word and focus when the suggestions take over', async () => {
    render(<SearchField {...usual} startWord="pizza" />);
    screen.getByLabelText('Zoek een gerecht').focus();
    await expect(screen.findByText('pizza with focus')).resolves.toBeDefined();
});

it('has a button that clears a word, before the suggestions are there', async () => {
    render(<SearchField {...usual} startWord="pizza" />);
    fireEvent.click(screen.getByRole('button', { name: 'Zoekterm wissen' }));
    expect(screen.queryByRole('button')).toBeNull();
    await expect(
        screen.findByText('with focus', { exact: false }),
    ).resolves.toBeDefined();
});

it('says so when the suggestions cannot be loaded, and stays', async () => {
    suggestions.fails = true;
    render(<SearchField {...usual} />);
    fireEvent.focus(screen.getByLabelText('Zoek een gerecht'));
    await vi.waitFor(() => expect(showMissingPart).toHaveBeenCalledTimes(1));
    expect(report).toHaveBeenCalledOnce();
    expect(screen.getByLabelText('Zoek een gerecht')).toBeDefined();
});

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import type * as Messages from '~/components/messages/messages';
import type * as Place from '~/components/messages/messages-place';

const SAVED = { kind: 'success', text: 'Opgeslagen.' } as const;
const FAILED = { kind: 'error', text: 'Er ging iets mis.' } as const;

const { calls } = vi.hoisted(() => ({
    calls: vi.fn<(...call: unknown[]) => void>(),
}));

vi.mock('~/components/messages/shown-messages', () => ({
    replaceMessages: (...input: unknown[]) => calls('replace', ...input),
    showMessage: (...input: unknown[]) => calls('show', ...input),
    showMissingPart: () => calls('missing'),
    Toaster: () => <p>Meldingen</p>,
}));

let messages: typeof Messages;
let place: typeof Place;

const settle = () => act(() => vi.dynamicImportSettled());

beforeEach(async () => {
    vi.resetModules();
    messages = await import('~/components/messages/messages');
    place = await import('~/components/messages/messages-place');
});

afterEach(() => {
    cleanup();
    document.body.replaceChildren();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
});

it('keeps the order of messages that are asked before their code is there', async () => {
    messages.showMessage(FAILED);
    messages.replaceMessages('cart', []);
    messages.showMissingPart();
    messages.showMessage(SAVED);
    expect(calls).not.toHaveBeenCalled();
    await settle();
    expect(calls.mock.calls).toEqual([
        ['show', FAILED],
        ['replace', 'cart', []],
        ['missing'],
        ['show', SAVED],
    ]);
});

it('has a place for messages after the first press, not before', async () => {
    const view = render(<place.MessagesPlace />);
    await settle();
    expect(view.container.textContent).toBe('');
    fireEvent.pointerDown(document.body);
    await settle();
    expect(view.container.textContent).toBe('Meldingen');
});

it('loads nothing to clear messages that were never shown', async () => {
    const view = render(<place.MessagesPlace />);
    messages.replaceMessages('list', []);
    await settle();
    expect(calls).not.toHaveBeenCalled();
    expect(view.container.textContent).toBe('');
});

it('says that a part is missing when its code does not arrive', async () => {
    const report = vi.fn();
    vi.stubGlobal('reportError', report);
    vi.spyOn(messages.shownMessages, 'load').mockRejectedValue(
        new Error('Offline'),
    );
    const missing = document.createElement('div');
    missing.id = 'missing-part';
    missing.hidden = true;
    document.body.append(missing);
    messages.showMessage(FAILED);
    await vi.waitFor(() => {
        expect(missing.hidden).toBe(false);
    });
    expect(report).toHaveBeenCalledOnce();
});

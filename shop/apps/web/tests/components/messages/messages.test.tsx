import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { StandingMessage } from '~/components/messages/messages';

const manager = { add: vi.fn(), close: vi.fn() };

vi.mock('~/components/ui/toast', () => ({
    createToastManager: () => manager,
}));

function load() {
    return import('~/components/messages/messages');
}

function standing(
    id: string,
    kind: StandingMessage['kind'],
    mayLeave: boolean,
): StandingMessage {
    return { id, kind, mayLeave, onlyConfirms: mayLeave, source: 'page' };
}

beforeEach(() => {
    vi.resetModules();
    manager.add.mockReset();
    manager.close.mockReset();
});

describe('messageId', () => {
    it('is made from kind, text and undo', async () => {
        const { messageId } = await load();
        const run = vi.fn();
        const message = { kind: 'success', text: 'Pizza verwijderd' } as const;
        expect(messageId(message)).toBe(messageId({ ...message }));
        expect(messageId(message)).not.toBe(
            messageId({ ...message, kind: 'info' }),
        );
        expect(messageId({ ...message, undo: { key: 'a', run } })).not.toBe(
            messageId({ ...message, undo: { key: 'b', run } }),
        );
    });
});

describe('shownTime', () => {
    it('is shorter on a phone when a message only confirms', async () => {
        const { shownTime } = await load();
        const message = { kind: 'success', text: 'Opgeslagen' } as const;
        const undo = { key: 'a', run: vi.fn() };
        expect(shownTime(message, false)).toBe(6000);
        expect(shownTime(message, true)).toBe(4000);
        expect(shownTime({ ...message, undo }, true)).toBe(6000);
    });

    it('has no end for an error and for a message that stays', async () => {
        const { shownTime } = await load();
        expect(shownTime({ kind: 'error', text: 'Fout' }, true)).toBe(0);
        expect(
            shownTime({ kind: 'info', stays: true, text: 'Let op' }, false),
        ).toBe(0);
    });
});

describe('surplusOf', () => {
    it('leaves four messages alone', async () => {
        const { surplusOf } = await load();
        const four = ['a', 'b', 'c', 'd'].map((id) =>
            standing(id, 'info', true),
        );
        expect(surplusOf(four)).toBeUndefined();
    });

    it('takes the oldest that may leave', async () => {
        const { surplusOf } = await load();
        expect(
            surplusOf([
                standing('new', 'success', true),
                standing('b', 'success', true),
                standing('c', 'info', true),
                standing('d', 'info', false),
                standing('old', 'error', false),
            ])?.id,
        ).toBe('c');
    });

    it('never pushes out an error', async () => {
        const { surplusOf } = await load();
        const errors = ['b', 'c', 'd', 'e'].map((id) =>
            standing(id, 'error', false),
        );
        expect(
            surplusOf([standing('new', 'success', true), ...errors]),
        ).toBeUndefined();
        expect(
            surplusOf([
                standing('new', 'error', false),
                standing('stays', 'info', false),
                ...errors.slice(1),
            ])?.id,
        ).toBe('stays');
    });
});

describe('showing', () => {
    it('keeps messages until the place is there', async () => {
        const { connectMessages, showMessage } = await load();
        showMessage({ kind: 'info', text: 'Welkom' });
        expect(manager.add).not.toHaveBeenCalled();
        connectMessages();
        expect(manager.add).toHaveBeenCalledOnce();
    });

    it('replaces only the messages of one source', async () => {
        const { connectMessages, messageId, replaceMessages, showMessage } =
            await load();
        connectMessages();
        const kept = { kind: 'info', text: 'Blijft' } as const;
        const old = { kind: 'info', text: 'Oud' } as const;
        showMessage({ ...kept, source: 'cart' });
        showMessage({ ...old, source: 'cart' });
        showMessage({ ...old, source: 'form', text: 'Formulier' });
        manager.add.mockClear();
        manager.close.mockClear();
        replaceMessages('cart', [kept, { kind: 'info', text: 'Nieuw' }]);
        expect(manager.close).toHaveBeenCalledWith(messageId(old));
        expect(manager.close).not.toHaveBeenCalledWith(messageId(kept));
        expect(manager.add).toHaveBeenCalledOnce();
    });

    it('names a missing part once per page', async () => {
        const { connectMessages, showMissingPart } = await load();
        connectMessages();
        showMissingPart();
        showMissingPart();
        expect(manager.add).toHaveBeenCalledOnce();
        window.history.pushState(null, '', '/another-page/');
        showMissingPart();
        expect(manager.add).toHaveBeenCalledTimes(2);
    });
});

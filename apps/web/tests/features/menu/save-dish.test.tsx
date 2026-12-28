import { ProblemCode } from '@minomarkt/shared/problems';
import type { SaveDishInput } from '@minomarkt/shared/shapes/own-dishes';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, assert, describe, expect, it, vi } from 'vitest';

import type * as Messages from '~/components/messages';
import type { ScreenMessage } from '~/components/messages';
import { SaveDish } from '~/features/menu/save-dish';

const { reload, showMessage, submitSavedDish, visitor } = vi.hoisted(() => ({
    reload: vi.fn(),
    showMessage: vi.fn<(message: ScreenMessage) => void>(),
    submitSavedDish: vi.fn(),
    visitor: { current: {} },
}));

vi.mock('~/components/messages', async (original) => ({
    ...(await original<typeof Messages>()),
    replaceMessages: vi.fn(),
    showMessage,
}));
vi.mock('~/features/menu/actions', () => ({ submitSavedDish }));
vi.mock('~/features/menu/visitor', () => ({
    useVisitor: () => visitor.current,
}));

function dish(id: string) {
    return {
        googleId: id,
        id,
        name: `Gerecht ${id}`,
        offer: null,
        photo: null,
        priceCents: 950,
        requiredCents: 0,
    };
}

function Page({
    isSignedIn = true,
    saved = [],
}: {
    readonly isSignedIn?: boolean;
    readonly saved?: readonly string[];
}) {
    const [savedDishIds, keepSavedDishes] = useState(saved);
    visitor.current = {
        customerId: isSignedIn ? 'cus_1' : null,
        isSignedIn,
        keepSavedDishes,
        reload,
        savedDishIds,
    };
    return ['one', 'two', 'one'].map((id, place) => (
        <SaveDish dish={dish(id)} key={place} />
    ));
}

const pressed = () =>
    screen
        .getAllByRole('button', { name: /^Bewaar .+ in verlanglijst$/ })
        .map((heart) => heart.getAttribute('aria-pressed') === 'true');

function press(place: number): void {
    const heart = screen.getAllByRole('button')[place];
    if (heart) {
        fireEvent.click(heart);
    }
}

function lastMessage(): ScreenMessage {
    const [message] = showMessage.mock.lastCall ?? [];
    assert(message);
    return message;
}

const answers = () => act(async () => vi.dynamicImportSettled());

afterEach(() => {
    vi.clearAllMocks();
});

describe('SaveDish', () => {
    it('shows a guest nothing', () => {
        render(<Page isSignedIn={false} />);
        expect(screen.queryAllByRole('button')).toEqual([]);
    });

    it('names the dish of every heart', () => {
        render(<Page />);
        expect(
            screen
                .getAllByRole('button')
                .map((heart) => heart.getAttribute('aria-label')),
        ).toEqual([
            'Bewaar Gerecht one in verlanglijst',
            'Bewaar Gerecht two in verlanglijst',
            'Bewaar Gerecht one in verlanglijst',
        ]);
    });

    it('changes every heart of the dish at once', async () => {
        submitSavedDish.mockResolvedValue({ dishIds: ['one'] });
        render(<Page />);

        press(0);
        expect(pressed()).toEqual([true, false, true]);
        await answers();

        expect(pressed()).toEqual([true, false, true]);
        expect(lastMessage().text).toBe('Toegevoegd aan verlanglijst');
    });

    it('keeps the order of quick presses', async () => {
        const sent: SaveDishInput[] = [];
        submitSavedDish.mockImplementation(async (input: SaveDishInput) => {
            sent.push(input);
            return { dishIds: input.saved ? ['one'] : [] };
        });
        render(<Page />);

        press(0);
        press(0);
        press(0);
        await answers();

        expect(sent.map(({ saved }) => saved)).toEqual([true, false, true]);
        expect(pressed()).toEqual([true, false, true]);
    });

    it('puts a dish back in its old place', async () => {
        submitSavedDish.mockResolvedValue({ dishIds: ['two'] });
        render(<Page saved={['one', 'two']} />);
        press(0);
        await answers();

        await act(async () => lastMessage().undo?.run());
        await answers();

        expect(submitSavedDish).toHaveBeenLastCalledWith(
            { dishId: 'one', position: 0, saved: true },
            'cus_1',
        );
    });

    it('takes the press back when it is refused', async () => {
        submitSavedDish.mockResolvedValue({
            code: ProblemCode.Busy,
            values: {},
        });
        render(<Page />);

        press(0);
        await answers();

        expect(pressed()).toEqual([false, false, false]);
        expect(lastMessage().kind).toBe('error');
    });

    it('reads the lists again when somebody else is signed in', async () => {
        submitSavedDish.mockResolvedValue({
            code: ProblemCode.ChangedMeanwhile,
            values: {},
        });
        render(<Page />);

        press(0);
        await answers();

        expect(lastMessage()).toMatchObject({
            kind: 'error',
            text: 'Je bent intussen met een ander account ingelogd. Er is niets opgeslagen.',
        });
        expect(reload).toHaveBeenCalledTimes(1);
    });

    it('asks to sign in when the session has ended', async () => {
        submitSavedDish.mockResolvedValue({
            code: ProblemCode.NotAllowed,
            values: {},
        });
        render(<Page />);

        press(0);
        await answers();

        expect(lastMessage()).toMatchObject({
            kind: 'info',
            stays: true,
            text: 'Log in om je verlanglijst te gebruiken.',
        });
        expect(reload).toHaveBeenCalledTimes(1);
    });
});

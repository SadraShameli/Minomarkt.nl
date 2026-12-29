import { ProblemCode } from '@minomarkt/shared/problems';
import type { SaveDishInput } from '@minomarkt/shared/shapes/own-dishes';
import { answered } from '@minomarkt/web/tests/answered';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import { useQuery } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, assert, describe, expect, it, vi } from 'vitest';

import type * as Messages from '~/components/messages';
import type { ScreenMessage } from '~/components/messages';
import { SaveDish } from '~/features/menu/save-dish';
import { savedDishes } from '~/features/menu/visitor-query';
import { createQueryClient } from '~/lib/query/query-client';
import { queryKeys } from '~/lib/query/query-keys';

const { showMessage, submitSavedDish, visitor } = vi.hoisted(() => ({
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

let client = createQueryClient();
let renew = vi.spyOn(client, 'invalidateQueries');

function Hearts({ customerId }: { readonly customerId: string | null }) {
    const { data: savedDishIds = [] } = useQuery(savedDishes(customerId ?? ''));
    visitor.current = { customerId, savedDishIds };
    return ['one', 'two', 'one'].map((id, place) => (
        <SaveDish dish={dish(id)} key={place} />
    ));
}

function showHearts(
    saved: readonly string[] = [],
    customerId: string | null = 'cus_1',
): void {
    client = createQueryClient();
    renew = vi.spyOn(client, 'invalidateQueries');
    if (customerId !== null) {
        client.setQueryData(savedDishes(customerId).queryKey, saved);
    }
    render(
        <WithQuery client={client}>
            <Hearts customerId={customerId} />
        </WithQuery>,
    );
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

afterEach(() => {
    vi.clearAllMocks();
});

describe('SaveDish', () => {
    it('shows a guest nothing', () => {
        showHearts([], null);
        expect(screen.queryAllByRole('button')).toEqual([]);
    });

    it('names the dish of every heart', () => {
        showHearts();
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

    it('changes every heart of the dish before the answer', async () => {
        showHearts();

        const answer = Promise.withResolvers<{ dishIds: string[] }>();
        submitSavedDish.mockReturnValue(answer.promise);
        press(0);
        await answered();
        expect(pressed()).toEqual([true, false, true]);
        answer.resolve({ dishIds: ['one'] });
        await answered();

        expect(pressed()).toEqual([true, false, true]);
        expect(lastMessage().text).toBe('Toegevoegd aan verlanglijst');
    });

    it('keeps the order of quick presses', async () => {
        const sent: SaveDishInput[] = [];
        const first = Promise.withResolvers<undefined>();
        submitSavedDish.mockImplementation(async (input: SaveDishInput) => {
            sent.push(input);
            await first.promise;
            return { dishIds: input.saved ? ['one'] : [] };
        });
        showHearts();

        press(0);
        await answered();
        press(0);
        await answered();
        press(0);
        await answered();
        expect(sent).toHaveLength(1);
        first.resolve(undefined);
        await answered();

        expect(sent.map(({ saved }) => saved)).toEqual([true, false, true]);
        expect(pressed()).toEqual([true, false, true]);
    });

    it('puts a dish back in its old place', async () => {
        submitSavedDish.mockResolvedValue({ dishIds: ['two'] });
        showHearts(['one', 'two']);
        press(0);
        await answered();

        await act(async () => lastMessage().undo?.run());
        await answered();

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
        showHearts();

        press(0);
        await answered();

        expect(pressed()).toEqual([false, false, false]);
        expect(lastMessage().kind).toBe('error');
    });

    it('reads the lists again when somebody else is signed in', async () => {
        submitSavedDish.mockResolvedValue({
            code: ProblemCode.ChangedMeanwhile,
            values: {},
        });
        showHearts();

        press(0);
        await answered();

        expect(lastMessage()).toMatchObject({
            kind: 'error',
            text: 'Je bent intussen met een ander account ingelogd. Er is niets opgeslagen.',
        });
        expect(renew).toHaveBeenCalledWith({ queryKey: queryKeys.visitor });
    });

    it('asks to sign in when the session has ended', async () => {
        submitSavedDish.mockResolvedValue({
            code: ProblemCode.NotAllowed,
            values: {},
        });
        showHearts();

        press(0);
        await answered();

        expect(lastMessage()).toMatchObject({
            kind: 'info',
            stays: true,
            text: 'Log in om je verlanglijst te gebruiken.',
        });
        expect(renew).toHaveBeenCalledWith({ queryKey: queryKeys.visitor });
    });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ChangeQueue, JOIN_MS } from '~/features/cart/change-queue';

const REFUSED = 'refused';

const answered = vi.fn();
let queue: ChangeQueue<string>;

function change(name: string, answer = 'fine', takesMs = 0) {
    const send = vi.fn(
        () =>
            new Promise<string>((resolve) => {
                setTimeout(resolve, takesMs, answer);
            }),
    );
    return { name, send };
}

const pass = (milliseconds: number) =>
    vi.advanceTimersByTimeAsync(milliseconds);

beforeEach(() => {
    vi.useFakeTimers();
    answered.mockClear();
    queue = new ChangeQueue<string>({
        answered,
        isRefused: (answer) => answer.startsWith(REFUSED),
    });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('ChangeQueue', () => {
    it('joins quick presses and sends only the last one', async () => {
        const wishes = ['2', '3', '4', '5'].map((answer) =>
            change('line:1', answer),
        );
        const answers = Promise.all(wishes.map((wish) => queue.want(wish)));
        await pass(JOIN_MS - 1);
        expect(wishes.some(({ send }) => send.mock.calls.length > 0)).toBe(
            false,
        );
        await pass(1);

        expect(wishes.map(({ send }) => send.mock.calls.length)).toEqual([
            0, 0, 0, 1,
        ]);
        await pass(1);
        expect(await answers).toEqual(['5', '5', '5', '5']);
    });

    it('sends one change at a time, in order', async () => {
        const first = change('add:1', 'first', 100);
        const second = change('add:2', 'second', 100);
        void queue.run(first);
        void queue.run(second);
        await pass(99);
        expect(second.send).not.toHaveBeenCalled();
        await pass(1);
        expect(second.send).toHaveBeenCalledOnce();
        await pass(100);
        expect(answered.mock.calls).toEqual([
            ['first', false],
            ['second', false],
        ]);
    });

    it('sends the last wish after a change that is under way', async () => {
        const first = change('line:1', '2', 100);
        const last = change('line:1', '4');
        void queue.want(first);
        await pass(JOIN_MS);
        void queue.want(change('line:1', '3'));
        const answer = queue.want(last);
        await pass(JOIN_MS + 100);

        expect(last.send).toHaveBeenCalledOnce();
        expect(await answer).toBe('4');
    });

    it('forgets a refusal when a newer wish waits', async () => {
        const first = queue.want(change('line:1', `${REFUSED}: 21`, 100));
        await pass(JOIN_MS);
        void queue.want(change('line:1', '20'));
        const settled = queue.settled();
        await pass(JOIN_MS + 100);

        expect(answered.mock.calls).toEqual([
            [`${REFUSED}: 21`, true],
            ['20', false],
        ]);
        expect(await first).toBe('20');
        expect(await settled).toBe(true);
    });

    it('goes on after a refusal and tells it at the end', async () => {
        void queue.run(change('add:1', REFUSED));
        const next = queue.run(change('add:2', 'second'));
        const settled = queue.settled();
        await pass(0);
        await pass(1);

        expect(await next).toBe('second');
        expect(await settled).toBe(false);
        expect(await queue.settled()).toBe(false);
    });

    it('starts without the refusals of before', async () => {
        void queue.run(change('add:1', REFUSED));
        await pass(0);
        void queue.run(change('add:2'));
        const settled = queue.settled();
        await pass(0);
        expect(await settled).toBe(true);
    });

    it('drops a waiting amount when its line is removed', async () => {
        const amount = change('line:1', '3');
        const waiting = queue.want(amount);
        const removal = queue.run(change('line:1', 'removed'));
        await pass(0);

        expect(await removal).toBe('removed');
        expect(await waiting).toBe('removed');
        await pass(JOIN_MS);
        expect(amount.send).not.toHaveBeenCalled();
    });

    it('sends at once when it is hurried', async () => {
        const wish = change('line:1');
        void queue.want(wish);
        queue.hurry();
        await pass(0);
        expect(wish.send).toHaveBeenCalledOnce();
    });

    it('is settled when nothing was asked', async () => {
        expect(queue.isRunning).toBe(false);
        expect(await queue.settled()).toBe(true);
    });
});

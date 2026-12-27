import { describe, expect, it, vi } from 'vitest';

import { Queue } from '../src/queue.ts';

function pretendWork() {
    const { promise, reject, resolve } = Promise.withResolvers<string>();
    return { finish: resolve, fail: reject, work: vi.fn(() => promise) };
}

async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
}

const never = new AbortController().signal;

describe('Queue', () => {
    it('runs two at a time and lets the third wait', async () => {
        const queue = new Queue(2);
        const [first, second, third] = [
            pretendWork(),
            pretendWork(),
            pretendWork(),
        ];
        const answers = [first, second, third].map(({ work }) =>
            queue.run(never, work),
        );
        await settle();
        expect(first.work).toHaveBeenCalledOnce();
        expect(second.work).toHaveBeenCalledOnce();
        expect(third.work).not.toHaveBeenCalled();

        first.finish('one');
        await settle();
        expect(third.work).toHaveBeenCalledOnce();

        second.finish('two');
        third.finish('three');
        await expect(Promise.all(answers)).resolves.toEqual([
            'one',
            'two',
            'three',
        ]);
    });

    it('starts the waiting ones in the order they came', async () => {
        const queue = new Queue(1);
        const order: number[] = [];
        await Promise.all(
            [1, 2, 3].map((number) =>
                queue.run(never, async () => {
                    order.push(number);
                }),
            ),
        );
        expect(order).toEqual([1, 2, 3]);
    });

    it('gives the place free after a failure', async () => {
        const queue = new Queue(1);
        const broken = pretendWork();
        const answer = queue.run(never, broken.work);
        broken.fail(new Error('broken'));
        await expect(answer).rejects.toThrow('broken');
        await expect(queue.run(never, async () => 'next')).resolves.toBe(
            'next',
        );
    });

    it('takes one that waits too long out of the row', async () => {
        const queue = new Queue(1);
        const busy = pretendWork();
        const late = pretendWork();
        const stop = new AbortController();
        const running = queue.run(never, busy.work);
        const waiting = queue.run(stop.signal, late.work);
        const last = queue.run(never, async () => 'last');
        await settle();

        stop.abort(new Error('too slow'));
        await expect(waiting).rejects.toThrow('too slow');

        busy.finish('done');
        await expect(running).resolves.toBe('done');
        await expect(last).resolves.toBe('last');
        expect(late.work).not.toHaveBeenCalled();
    });

    it('answers at once when running work is stopped, and keeps its place until it ends', async () => {
        const queue = new Queue(1);
        const slow = pretendWork();
        const next = pretendWork();
        const stop = new AbortController();
        const running = queue.run(stop.signal, slow.work);
        const waiting = queue.run(never, next.work);
        await settle();

        stop.abort(new Error('too slow'));
        await expect(running).rejects.toThrow('too slow');
        expect(next.work).not.toHaveBeenCalled();

        slow.fail(new Error('page closed'));
        await settle();
        expect(next.work).toHaveBeenCalledOnce();
        next.finish('next');
        await expect(waiting).resolves.toBe('next');
    });

    it('starts nothing for a request that has gone already', async () => {
        const queue = new Queue(1);
        const gone = pretendWork();
        await expect(
            queue.run(AbortSignal.abort(new Error('gone')), gone.work),
        ).rejects.toThrow('gone');
        expect(gone.work).not.toHaveBeenCalled();
    });
});

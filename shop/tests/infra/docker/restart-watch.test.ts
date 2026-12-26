import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    type MarkStore,
    RESTART_WANTED,
    RestartTurn,
    ShopProgram,
    startedKey,
} from '../../../infra/docker/restart-turn.ts';

const MINUTE = 60_000;
const ORDER = [ShopProgram.Worker, ShopProgram.Web, ShopProgram.Medusa];

let marks: Map<string, string>;
let time: number;

const store: MarkStore = {
    del: async (key) => marks.delete(key),
    get: async (key) => marks.get(key) ?? null,
    set: async (key, value) => marks.set(key, value),
};

const brokenStore: MarkStore = {
    del: () => Promise.reject(new Error('no Redis')),
    get: () => Promise.reject(new Error('no Redis')),
    set: () => Promise.reject(new Error('no Redis')),
};

function press(id: string): void {
    marks.set(RESTART_WANTED, JSON.stringify({ id, order: ORDER }));
}

function makeProgram(program: ShopProgram, alive = true) {
    const state = { alive };
    const stop = vi.fn();
    const turn = new RestartTurn({
        isAlive: async () => state.alive,
        now: () => time,
        program,
        stop,
    });
    return { look: () => turn.look(store), state, stop, turn };
}

async function startAll() {
    const worker = makeProgram(ShopProgram.Worker);
    const web = makeProgram(ShopProgram.Web);
    const medusa = makeProgram(ShopProgram.Medusa);
    for (const program of [worker, web, medusa]) {
        await program.look();
    }
    return { medusa, web, worker };
}

beforeEach(() => {
    marks = new Map();
    time = 0;
});

describe('the start of a program', () => {
    it('writes that it started without a mark', async () => {
        await makeProgram(ShopProgram.Web).look();
        expect(marks.get(startedKey(ShopProgram.Web))).toBe('');
    });

    it('writes the id it found and does not stop for that mark', async () => {
        press('first');
        const worker = makeProgram(ShopProgram.Worker);
        await worker.look();
        await worker.look();
        expect(marks.get(startedKey(ShopProgram.Worker))).toBe('first');
        expect(worker.stop).not.toHaveBeenCalled();
    });

    it('writes nothing before the program answers', async () => {
        press('first');
        const worker = makeProgram(ShopProgram.Worker, false);
        await worker.look();
        expect(marks.has(startedKey(ShopProgram.Worker))).toBe(false);

        worker.state.alive = true;
        await worker.look();
        expect(marks.get(startedKey(ShopProgram.Worker))).toBe('first');
    });

    it('stops for a mark that came while it was starting', async () => {
        await startAll();
        const worker = makeProgram(ShopProgram.Worker, false);
        await worker.look();
        press('first');
        await worker.look();
        expect(worker.stop).not.toHaveBeenCalled();

        worker.state.alive = true;
        await worker.look();
        expect(worker.stop).toHaveBeenCalledOnce();
    });
});

describe('a restart', () => {
    it('stops the programs one after the other', async () => {
        const { medusa, web, worker } = await startAll();
        press('first');

        await medusa.look();
        await web.look();
        await worker.look();
        expect(worker.stop).toHaveBeenCalledOnce();
        expect(web.stop).not.toHaveBeenCalled();
        expect(medusa.stop).not.toHaveBeenCalled();

        await web.look();
        expect(web.stop).not.toHaveBeenCalled();

        await makeProgram(ShopProgram.Worker).look();
        await medusa.look();
        await web.look();
        expect(web.stop).toHaveBeenCalledOnce();
        expect(medusa.stop).not.toHaveBeenCalled();

        await makeProgram(ShopProgram.Web).look();
        await medusa.look();
        expect(medusa.stop).toHaveBeenCalledOnce();

        await makeProgram(ShopProgram.Medusa).look();
        for (const program of ORDER) {
            expect(marks.get(startedKey(program))).toBe('first');
        }
    });

    it('stops a program only once', async () => {
        const { worker } = await startAll();
        press('first');
        await worker.look();
        await worker.look();
        expect(worker.stop).toHaveBeenCalledOnce();
        expect(marks.has(startedKey(ShopProgram.Worker))).toBe(false);
    });

    it('leaves a program alone that is not in the order', async () => {
        const { web } = await startAll();
        marks.set(
            RESTART_WANTED,
            JSON.stringify({ id: 'first', order: [ShopProgram.Worker] }),
        );
        await web.look();
        expect(web.stop).not.toHaveBeenCalled();
    });
});

describe('a program that does not come back', () => {
    it('keeps the next ones up', async () => {
        const { medusa, web, worker } = await startAll();
        press('first');
        await worker.look();
        for (time = 0; time <= 9 * MINUTE; time += MINUTE) {
            await web.look();
            await medusa.look();
        }
        expect(web.stop).not.toHaveBeenCalled();
        expect(medusa.stop).not.toHaveBeenCalled();
    });

    it('goes on when it comes back within 5 minutes', async () => {
        const { web, worker } = await startAll();
        press('first');
        await worker.look();
        await web.look();
        time = 4 * MINUTE;
        await makeProgram(ShopProgram.Worker).look();
        await web.look();
        expect(web.stop).toHaveBeenCalledOnce();
    });

    it('stops nothing more when it comes back later', async () => {
        const { web, worker } = await startAll();
        press('first');
        await worker.look();
        await web.look();
        time = 6 * MINUTE;
        await makeProgram(ShopProgram.Worker).look();
        await web.look();
        await web.look();
        expect(web.stop).not.toHaveBeenCalled();
    });

    it('follows a new press after that', async () => {
        const { web, worker } = await startAll();
        press('first');
        await worker.look();
        await web.look();
        time = 6 * MINUTE;
        await web.look();
        press('second');
        await web.look();
        await makeProgram(ShopProgram.Worker).look();
        await web.look();
        expect(web.stop).toHaveBeenCalledOnce();
    });
});

describe('a second press during a restart', () => {
    it('waits until the program that is away is back', async () => {
        const { web, worker } = await startAll();
        press('first');
        await worker.look();
        const newWorker = makeProgram(ShopProgram.Worker);
        await newWorker.look();
        await web.look();
        expect(web.stop).toHaveBeenCalledOnce();

        press('second');
        await newWorker.look();
        expect(newWorker.stop).not.toHaveBeenCalled();
        expect(marks.get(startedKey(ShopProgram.Worker))).toBe('first');

        const newWeb = makeProgram(ShopProgram.Web);
        await newWeb.look();
        await newWorker.look();
        expect(newWorker.stop).toHaveBeenCalledOnce();

        await newWeb.look();
        expect(newWeb.stop).not.toHaveBeenCalled();
    });

    it('never has two programs away at the same time', async () => {
        const { medusa, web, worker } = await startAll();
        press('first');
        await worker.look();
        press('second');
        await web.look();
        await medusa.look();
        expect(web.stop).not.toHaveBeenCalled();
        expect(medusa.stop).not.toHaveBeenCalled();
    });
});

describe('without Redis', () => {
    it('stops nothing and goes on when Redis is back', async () => {
        const { worker } = await startAll();
        await expect(worker.turn.look(brokenStore)).rejects.toThrow();
        expect(worker.stop).not.toHaveBeenCalled();

        press('first');
        await worker.look();
        expect(worker.stop).toHaveBeenCalledOnce();
    });

    it('takes the first mark it can read as the one of its start', async () => {
        press('first');
        const worker = makeProgram(ShopProgram.Worker);
        await expect(worker.turn.look(brokenStore)).rejects.toThrow();
        await worker.look();
        expect(worker.stop).not.toHaveBeenCalled();
        expect(marks.get(startedKey(ShopProgram.Worker))).toBe('first');
    });
});

describe('a mark that cannot be understood', () => {
    it.each(['first', '{}', '{"id":"first","order":["render"]}'])(
        'stops nothing for %s',
        async (mark) => {
            const { worker } = await startAll();
            marks.set(RESTART_WANTED, mark);
            await expect(worker.look()).rejects.toThrow();
            expect(worker.stop).not.toHaveBeenCalled();
        },
    );
});

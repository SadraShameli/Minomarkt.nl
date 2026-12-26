import { z } from 'zod';

export const ShopProgram = {
    Worker: 'worker',
    Web: 'web',
    Medusa: 'medusa',
} as const;

export type ShopProgram = (typeof ShopProgram)[keyof typeof ShopProgram];

export const programSchema = z.enum(ShopProgram);

export const RESTART_WANTED = 'restart:wanted';

const GIVE_UP_MILLISECONDS = 5 * 60 * 1000;

const wantedSchema = z.object({
    id: z.string().min(1),
    order: z.array(programSchema).min(1),
});

type Wanted = z.infer<typeof wantedSchema>;

export interface MarkStore {
    del: (key: string) => Promise<unknown>;
    get: (key: string) => Promise<string | null>;
    set: (key: string, value: string) => Promise<unknown>;
}

interface TurnParts {
    isAlive: () => Promise<boolean>;
    now: () => number;
    program: ShopProgram;
    stop: () => void;
}

export function startedKey(program: ShopProgram): string {
    return `restart:started:${program}`;
}

export class RestartTurn {
    readonly #parts: TurnParts;
    #alive = false;
    #foundId: string | null = null;
    #givenUpId: string | null = null;
    #previousAway: { id: string; since: number } | null = null;
    #stopped = false;

    constructor(parts: TurnParts) {
        this.#parts = parts;
    }

    async look(store: MarkStore): Promise<void> {
        if (this.#stopped) {
            return;
        }
        const wanted = readWanted(await store.get(RESTART_WANTED));
        this.#foundId ??= wanted?.id ?? '';
        this.#alive ||= await this.#parts.isAlive();
        if (!this.#alive) {
            return;
        }
        const ownKey = startedKey(this.#parts.program);
        await store.set(ownKey, this.#foundId);
        if (!wanted || !(await this.#isTurn(wanted, store))) {
            return;
        }
        await store.del(ownKey);
        if (!(await this.#othersAreUp(wanted, store))) {
            await store.set(ownKey, this.#foundId);
            return;
        }
        this.#stopped = true;
        this.#parts.stop();
    }

    async #isTurn(wanted: Wanted, store: MarkStore): Promise<boolean> {
        const place = wanted.order.indexOf(this.#parts.program);
        if (
            place === -1 ||
            wanted.id === this.#foundId ||
            wanted.id === this.#givenUpId
        ) {
            return false;
        }
        const previous = wanted.order[place - 1];
        if (previous === undefined) {
            return true;
        }
        const startedWith = await store.get(startedKey(previous));
        this.#watchPrevious(startedWith, wanted.id);
        return startedWith === wanted.id && wanted.id !== this.#givenUpId;
    }

    #watchPrevious(startedWith: string | null, wantedId: string): void {
        const now = this.#parts.now();
        const since =
            this.#previousAway?.id === wantedId
                ? this.#previousAway.since
                : now;
        if (now - since >= GIVE_UP_MILLISECONDS) {
            this.#givenUpId = wantedId;
        }
        this.#previousAway =
            startedWith === null ? { id: wantedId, since } : null;
    }

    async #othersAreUp(wanted: Wanted, store: MarkStore): Promise<boolean> {
        const others = wanted.order.filter(
            (program) => program !== this.#parts.program,
        );
        const marks = await Promise.all(
            others.map((program) => store.get(startedKey(program))),
        );
        return marks.every((mark) => mark !== null);
    }
}

function readWanted(text: string | null): Wanted | null {
    return text === null ? null : wantedSchema.parse(JSON.parse(text));
}

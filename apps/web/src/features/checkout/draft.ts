import { ProblemCode } from '@minomarkt/shared/problems';
import type { ActionKey, Id } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { CartDetails, ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import * as z from 'zod/mini';

import type { CartAnswer, KeptCart } from '~/features/cart/cart-answer';

import { restBeforeAskingAgain } from './place-order';

const DRAFT = 'mino-checkout-draft';
const REST_AFTER_CHOICE_MS = 500;
const MOST_TRIES = 3;

const Draft = z.exactPartial(
    z.object({
        email: z.string(),
        firstName: z.string(),
        lastName: z.string(),
        method: z.nullable(z.enum(PayMethod)),
        note: z.string(),
        phone: z.string(),
        pickup: ChosenTime,
        pickupByShop: z.boolean(),
        way: z.enum(WayToPay),
    }),
);
export type Draft = z.infer<typeof Draft>;

const KeptDraft = z.extend(Draft, {
    owner: z._default(z.nullable(z.string()), null),
});

interface SentDetails {
    readonly details: CartDetails;
    readonly key: ActionKey;
    readonly owner: Id | null;
}

interface Attempt extends Omit<SentDetails, 'owner'> {
    readonly typed: Draft;
}

interface SaverOptions {
    readonly onSaved: (kept: KeptCart) => void;
    readonly owner: Id | null;
    readonly save: (sent: SentDetails) => Promise<CartAnswer>;
}

const NO_ANSWER: CartAnswer = {
    kept: undefined,
    problem: { code: ProblemCode.Busy, values: {} },
};

export function readDraft(reader: Id | null): Draft {
    try {
        const kept = KeptDraft.parse(
            JSON.parse(window.sessionStorage.getItem(DRAFT) ?? '{}'),
        );
        const { owner, ...draft } = kept;
        return owner === null || owner === reader ? draft : {};
    } catch {
        return {};
    }
}

function writeDraft(draft: Draft, owner: Id | null): void {
    try {
        if (Object.keys(draft).length === 0) {
            window.sessionStorage.removeItem(DRAFT);
        } else {
            window.sessionStorage.setItem(
                DRAFT,
                JSON.stringify({ ...draft, owner }),
            );
        }
    } catch (error) {
        console.warn('The browser keeps no draft of the checkout', error);
    }
}

export function forgetDraft(): void {
    writeDraft({}, null);
}

export function newestDetails(cart: CartView, draft: Draft) {
    const { contact, method, note, pickup, pickupByShop, way } = cart;
    return {
        email: contact.email ?? '',
        firstName: contact.firstName ?? '',
        lastName: contact.lastName ?? '',
        method,
        note,
        phone: contact.phone ?? '',
        pickup,
        pickupByShop,
        way,
        ...draft,
    };
}

function only(
    draft: Draft,
    isKept: (name: string, value: unknown) => boolean,
): Draft {
    return Object.fromEntries(
        Object.entries(draft).filter(([name, value]) => isKept(name, value)),
    );
}

function withoutSaved(waiting: Draft, saved: Draft): Draft {
    const before = new Map<string, unknown>(Object.entries(saved));
    return only(
        waiting,
        (name, value) =>
            !before.has(name) ||
            JSON.stringify(before.get(name)) !== JSON.stringify(value),
    );
}

function sendable(waiting: Draft): Draft {
    const checked = CartDetails.safeParse(waiting);
    if (checked.success) {
        return waiting;
    }
    const wrong = new Set(checked.error.issues.map(({ path }) => path[0]));
    return only(waiting, (name) => !wrong.has(name));
}

export class DetailsSaver {
    private waiting: Draft;

    private unanswered: Attempt | null = null;

    private running: Promise<ShopProblem | null> | null = null;

    private timer: ReturnType<typeof setTimeout> | undefined;

    private isClosed = false;

    public constructor(private readonly options: SaverOptions) {
        this.waiting = readDraft(options.owner);
    }

    public close(): void {
        clearTimeout(this.timer);
        this.isClosed = true;
    }

    public reopen(): void {
        this.isClosed = false;
    }

    public type(changes: Draft): void {
        if (this.isClosed) {
            return;
        }
        this.waiting = { ...this.waiting, ...changes };
        writeDraft(this.waiting, this.options.owner);
    }

    public choose(changes: Draft): void {
        this.type(changes);
        clearTimeout(this.timer);
        if (this.isClosed) {
            return;
        }
        this.timer = setTimeout(() => {
            void this.saveNow();
        }, REST_AFTER_CHOICE_MS);
    }

    public saveNow(): Promise<ShopProblem | null> {
        clearTimeout(this.timer);
        if (this.isClosed) {
            return Promise.resolve(null);
        }
        this.running ??= this.saveAll().finally(() => {
            this.running = null;
        });
        return this.running;
    }

    private async saveAll(): Promise<ShopProblem | null> {
        for (
            let attempt = this.nextAttempt();
            attempt !== null;
            attempt = this.nextAttempt()
        ) {
            this.unanswered = attempt;
            const { kept, problem } = await this.send(attempt);
            if (problem !== null) {
                if (problem.code !== ProblemCode.Busy) {
                    this.unanswered = null;
                }
                return problem;
            }
            this.unanswered = null;
            this.waiting = withoutSaved(this.waiting, attempt.typed);
            writeDraft(this.waiting, this.options.owner);
            if (kept) {
                this.options.onSaved(kept);
            }
        }
        return null;
    }

    private nextAttempt(): Attempt | null {
        if (this.unanswered !== null) {
            return this.unanswered;
        }
        const typed = sendable(this.waiting);
        return Object.keys(typed).length === 0
            ? null
            : {
                  details: CartDetails.parse(typed),
                  key: crypto.randomUUID(),
                  typed,
              };
    }

    private async send({ details, key }: Attempt): Promise<CartAnswer> {
        for (let tries = 1; ; tries += 1) {
            const { owner, save } = this.options;
            const answer = await save({ details, key, owner }).catch(
                () => NO_ANSWER,
            );
            const isUnknown = answer.problem?.code === ProblemCode.Busy;
            if (!isUnknown || tries === MOST_TRIES) {
                return answer;
            }
            await restBeforeAskingAgain();
        }
    }
}

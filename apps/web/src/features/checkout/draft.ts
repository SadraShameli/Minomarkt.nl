import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import type { ActionKey } from '@minomarkt/shared/shapes/basics';
import { CartDetails, type CartView } from '@minomarkt/shared/shapes/cart';
import { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import * as z from 'zod';

import type { CartAnswer, KeptCart } from '~/features/cart/cart-answer';

const DRAFT = 'mino-checkout-draft';
const REST_AFTER_CHOICE_MS = 500;
const REST_BEFORE_ASKING_AGAIN_MS = 2000;
const MOST_TRIES = 3;

const Draft = z
    .object({
        email: z.string(),
        firstName: z.string(),
        lastName: z.string(),
        method: z.enum(PayMethod).nullable(),
        note: z.string(),
        phone: z.string(),
        pickup: ChosenTime,
        reviewNoticeShown: z.boolean(),
        reviewRefused: z.boolean(),
        way: z.enum(WayToPay),
    })
    .partial();
export type Draft = z.infer<typeof Draft>;

interface SentDetails {
    readonly details: CartDetails;
    readonly key: ActionKey;
}

interface Attempt extends SentDetails {
    readonly typed: Draft;
}

interface SaverOptions {
    readonly onSaved: (kept: KeptCart) => void;
    readonly save: (sent: SentDetails) => Promise<CartAnswer>;
}

const NO_ANSWER: CartAnswer = {
    kept: undefined,
    problem: { code: ProblemCode.Busy, values: {} },
};

export function readDraft(): Draft {
    try {
        const draft: unknown = JSON.parse(
            window.sessionStorage.getItem(DRAFT) ?? '{}',
        );
        return Draft.safeParse(draft).data ?? {};
    } catch {
        return {};
    }
}

function writeDraft(draft: Draft): void {
    try {
        if (Object.keys(draft).length === 0) {
            window.sessionStorage.removeItem(DRAFT);
        } else {
            window.sessionStorage.setItem(DRAFT, JSON.stringify(draft));
        }
    } catch (error) {
        console.warn('The browser keeps no draft of the checkout', error);
    }
}

export function forgetDraft(): void {
    writeDraft({});
}

export function newestDetails(cart: CartView, draft: Draft) {
    const { contact, method, note, pickup, reviewRefused, way } = cart;
    return {
        email: contact.email ?? '',
        firstName: contact.firstName ?? '',
        lastName: contact.lastName ?? '',
        method,
        note,
        phone: contact.phone ?? '',
        pickup,
        reviewRefused,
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

function rest(milliseconds: number): Promise<void> {
    return new Promise((resolve) => {
        setTimeout(resolve, milliseconds);
    });
}

export class DetailsSaver {
    private waiting = readDraft();

    private unanswered: Attempt | null = null;

    private running: Promise<ShopProblem | null> | null = null;

    private timer: ReturnType<typeof setTimeout> | undefined;

    private isClosed = false;

    public constructor(private readonly options: SaverOptions) {}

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
        writeDraft(this.waiting);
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
            writeDraft(this.waiting);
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
            const answer = await this.options
                .save({ details, key })
                .catch(() => NO_ANSWER);
            const isUnknown = answer.problem?.code === ProblemCode.Busy;
            if (!isUnknown || tries === MOST_TRIES) {
                return answer;
            }
            await rest(REST_BEFORE_ASKING_AGAIN_MS);
        }
    }
}

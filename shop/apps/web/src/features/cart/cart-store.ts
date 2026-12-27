import { ProblemCode } from '@minomarkt/shared/problems';
import type { ActionKey, Id } from '@minomarkt/shared/shapes/basics';
import {
    type CartView,
    LONGEST_AMOUNT,
} from '@minomarkt/shared/shapes/cart';

import { readCookie } from '~/features/consent/choice';
import { writeCookie } from '~/features/consent/write-cookie';
import { openPrivatePage } from '~/features/measuring';
import type { OrderAnswer } from '~/features/menu';
import {
    answerInTime,
    LONGEST_WAIT_FOR_ORDER_MS,
} from '~/lib/answer-in-time';

import { type CartAnswer, isLastDay, type KeptCart } from './cart-answer';
import {
    type CartEvent,
    type CartWish,
    submitWish,
    WishKind,
} from './cart-wishes';
import { ChangeQueue } from './change-queue';
import { COUNT_COOKIE, countIn, countMark } from './count-cookie';
import { askCart } from './server/cart-actions';

export const OrderChoice = {
    Cancel: 'cancel',
    Pay: 'pay',
    Stay: 'stay',
} as const;

export type OrderChoice = (typeof OrderChoice)[keyof typeof OrderChoice];

export interface AskedOrder {
    readonly address: string;
    readonly choose: (choice: OrderChoice) => void;
}

export interface CartSnapshot {
    readonly amounts: ReadonlyMap<Id, number>;
    readonly askedOrder: AskedOrder | null;
    readonly busyIds: readonly Id[];
    readonly cart: CartView | null;
    readonly changesDishes: boolean;
    readonly count: number;
    readonly isChanging: boolean;
    readonly isWaiting: boolean;
    readonly orderAddress: string | null;
    readonly wishedPieces: ReadonlyMap<Id, number>;
}

interface Outcome extends CartAnswer {
    readonly before: CartView | null;
    readonly isLeftAlone: boolean;
    readonly wish: CartWish | null;
}

interface Attempt {
    readonly before: CartView | null;
    readonly key: ActionKey;
    readonly wish: CartWish;
}

interface WishedDish {
    readonly amount: number;
    alreadyThere: number | null;
}

type Plan = (cart: CartView | null) => CartWish | null;

const RunningKind = {
    Discounts: 'discounts',
    Dishes: 'dishes',
    Reading: 'reading',
} as const;

interface Running {
    readonly ids: readonly Id[];
    readonly kind: (typeof RunningKind)[keyof typeof RunningKind];
}

const READING = 'read';

const DISCOUNT_WISHES: readonly WishKind[] = [
    WishKind.AddCoupon,
    WishKind.RememberWelcome,
    WishKind.RemoveCoupon,
    WishKind.SetPoints,
];

const NOTHING_KNOWN: CartSnapshot = {
    amounts: new Map(),
    askedOrder: null,
    busyIds: [],
    cart: null,
    changesDishes: false,
    count: 0,
    isChanging: false,
    isWaiting: false,
    orderAddress: null,
    wishedPieces: new Map(),
};

const NO_ANSWER: CartAnswer = {
    kept: undefined,
    problem: { code: ProblemCode.Busy, values: {} },
};

function readCountCookie(): string | null {
    return readCookie(document.cookie, COUNT_COOKIE);
}

function amountIn(cart: CartView | null, dishId: Id): number {
    return (cart?.lines ?? [])
        .filter((line) => line.dishId === dishId)
        .reduce((sum, { pieces }) => sum + pieces, 0);
}

function planDish(
    dishId: Id,
    amount: number,
    cart: CartView | null,
): CartWish | null {
    const difference = amount - amountIn(cart, dishId);
    const line = cart?.lines.findLast((one) => one.dishId === dishId);
    if (difference === 0) {
        return null;
    }
    if (line === undefined) {
        return {
            kind: WishKind.AddDish,
            order: { choices: [], dishId, pieces: amount },
        };
    }
    const pieces = line.pieces + difference;
    return pieces > 0
        ? {
              change: { lineId: line.id, pieces },
              kind: WishKind.ChangeLine,
          }
        : { kind: WishKind.RemoveLine, lineId: line.id };
}

function nameOf(wish: CartWish): string {
    switch (wish.kind) {
        case WishKind.AddDish:
            return `${wish.kind}:${wish.order.dishId}`;
        case WishKind.RemoveLine:
            return wish.lineId;
        case WishKind.RemovePackage:
            return wish.packageKey;
        default:
            return wish.kind;
    }
}

function isSameWish(one: CartWish, other: CartWish): boolean {
    return JSON.stringify(one) === JSON.stringify(other);
}

function unpaidOrderIn({ kept, problem }: CartAnswer): string | null {
    return problem?.code === ProblemCode.CartAlreadyOrdered && kept
        ? problem.values.address
        : null;
}

async function inTime(
    ask: () => Promise<CartAnswer>,
    longestWaitMs?: number,
): Promise<CartAnswer> {
    const answer = await answerInTime(ask, longestWaitMs);
    return typeof answer === 'string' ? NO_ANSWER : answer;
}

export class CartStore {
    private askedOrder: AskedOrder | null = null;

    private hasToRead = false;

    private kept: KeptCart | null = null;

    private readonly listeners = new Set<(event: CartEvent) => void>();

    private orderAddress: string | null = null;

    private readonly queue = new ChangeQueue<Outcome>({
        answered: (outcome, isReplaced) => {
            this.receive(outcome);
            this.tell(outcome, isReplaced);
        },
        isRefused: ({ problem, wish }) => problem !== null && wish !== null,
    });

    private running: Running[] = [];

    private seenCookie: string | null = null;

    private snapshot = NOTHING_KNOWN;

    private unanswered: Attempt | null = null;

    private readonly watchers = new Set<() => void>();

    private readonly wishedDishes = new Map<Id, WishedDish>();

    private readonly wishedPieces = new Map<Id, number>();

    public readonly read = (): CartSnapshot => this.snapshot;

    public readonly watch = (tell: () => void): (() => void) => {
        this.watchers.add(tell);
        return () => {
            this.watchers.delete(tell);
        };
    };

    public listen(tell: (event: CartEvent) => void): () => void {
        this.listeners.add(tell);
        return () => {
            this.listeners.delete(tell);
        };
    }

    public start(): () => void {
        const ended = new AbortController();
        const { signal } = ended;
        const follow = (): void => {
            this.followCookie();
        };
        const followWhenSeen = (): void => {
            if (document.visibilityState === 'visible') {
                follow();
            }
        };
        const hurry = (): void => {
            this.queue.hurry();
        };
        window.addEventListener('focus', follow, { signal });
        window.addEventListener('pageshow', follow, { signal });
        window.addEventListener('pagehide', hurry, { signal });
        document.addEventListener('visibilitychange', followWhenSeen, {
            signal,
        });
        follow();
        return () => {
            ended.abort();
        };
    }

    public take(loaded: CartAnswer): void {
        if (!this.queue.isRunning) {
            this.receiveFromPage(loaded);
        }
    }

    public startWith(loaded: CartAnswer): void {
        const cookie = readCountCookie();
        const known = loaded.kept
            ? encodeURIComponent(countMark(loaded.kept.cart))
            : null;
        if (
            loaded.kept === undefined ||
            cookie !== known ||
            this.queue.isRunning
        ) {
            this.readAgain();
        } else {
            this.receiveFromPage(loaded);
        }
    }

    public change(
        wish: CartWish,
        busyIds: readonly Id[] = [],
    ): Promise<OrderAnswer> {
        return this.follow(
            {
                ids: busyIds,
                kind: DISCOUNT_WISHES.includes(wish.kind)
                    ? RunningKind.Discounts
                    : RunningKind.Dishes,
            },
            this.queue.run({
                name: nameOf(wish),
                send: () => this.send(() => wish),
            }),
        );
    }

    public wantLine(lineId: Id, pieces: number): Promise<OrderAnswer> {
        return this.wantPieces(lineId, pieces, (cart) =>
            cart?.lines.find(({ id }) => id === lineId)?.pieces === pieces
                ? null
                : { change: { lineId, pieces }, kind: WishKind.ChangeLine },
        );
    }

    public wantPackage(
        packageKey: Id,
        pieces: number,
    ): Promise<OrderAnswer> {
        return this.wantPieces(packageKey, pieces, (cart) =>
            cart?.packages.find(({ key }) => key === packageKey)?.pieces ===
            pieces
                ? null
                : {
                      change: { packageKey, pieces },
                      kind: WishKind.ChangePackage,
                  },
        );
    }

    public wantDish(dishId: Id, amount: number): Promise<OrderAnswer> {
        const earlier = this.wishedDishes.get(dishId);
        const isCartUnknown = this.hasToRead && this.kept === null;
        const start =
            isCartUnknown && !this.isAddingUnanswered(dishId) ? null : 0;
        const wished: WishedDish = {
            alreadyThere: earlier ? earlier.alreadyThere : start,
            amount,
        };
        this.wishedDishes.set(dishId, wished);
        return this.follow(
            { ids: [dishId], kind: RunningKind.Dishes },
            this.queue.want({
                name: dishId,
                send: () =>
                    this.send((cart) => {
                        wished.alreadyThere ??= amountIn(cart, dishId);
                        this.settleStart(dishId, wished.alreadyThere);
                        return planDish(
                            dishId,
                            this.amountOf(wished),
                            cart,
                        );
                    }),
            }),
            () => {
                if (this.wishedDishes.get(dishId) === wished) {
                    this.wishedDishes.delete(dishId);
                }
            },
        );
    }

    public readAgain(): void {
        this.hasToRead = true;
        this.seenCookie = readCountCookie();
        if (this.running.some(({ kind }) => kind === RunningKind.Reading)) {
            return;
        }
        void this.follow(
            { ids: [], kind: RunningKind.Reading },
            this.queue.run({
                name: READING,
                send: () => this.send(() => null),
            }),
        );
    }

    public followCookie(): void {
        const cookie = readCountCookie();
        if (cookie === this.seenCookie || this.queue.isRunning) {
            return;
        }
        if (cookie === null) {
            const address = this.kept?.cart.openOrder?.address;
            this.receive({
                kept: null,
                problem:
                    address === undefined
                        ? null
                        : {
                              code: ProblemCode.CartAlreadyOrdered,
                              values: { address },
                          },
            });
            return;
        }
        this.readAgain();
    }

    public settled(): Promise<boolean> {
        this.queue.hurry();
        return this.queue.settled();
    }

    private isAddingUnanswered(dishId: Id): boolean {
        const wish = this.unanswered?.wish;
        return (
            wish?.kind === WishKind.AddDish && wish.order.dishId === dishId
        );
    }

    private attemptFor(wish: CartWish, before: CartView | null): Attempt {
        return this.unanswered && isSameWish(this.unanswered.wish, wish)
            ? this.unanswered
            : { before, key: crypto.randomUUID(), wish };
    }

    private settleStart(dishId: Id, alreadyThere: number): void {
        const latest = this.wishedDishes.get(dishId);
        if (latest) {
            latest.alreadyThere ??= alreadyThere;
        }
    }

    private amountOf({ alreadyThere, amount }: WishedDish): number {
        return Math.min(amount + (alreadyThere ?? 0), LONGEST_AMOUNT);
    }

    private wantPieces(
        id: Id,
        pieces: number,
        plan: Plan,
    ): Promise<OrderAnswer> {
        this.wishedPieces.set(id, pieces);
        return this.follow(
            { ids: [id], kind: RunningKind.Dishes },
            this.queue.want({ name: id, send: () => this.send(plan) }),
            () => {
                if (this.wishedPieces.get(id) === pieces) {
                    this.wishedPieces.delete(id);
                }
            },
        );
    }

    private async follow(
        change: Running,
        sending: Promise<Outcome>,
        end?: () => void,
    ): Promise<OrderAnswer> {
        this.running = [...this.running, change];
        this.publish();
        const { problem } = await sending;
        this.running = this.running.filter((one) => one !== change);
        end?.();
        this.publish();
        return (
            problem ??
            this.kept?.cart ?? { code: ProblemCode.CartEmpty, values: {} }
        );
    }

    private async send(plan: Plan): Promise<Outcome> {
        if (this.hasToRead) {
            const loaded = await inTime(askCart);
            if (loaded.kept === undefined) {
                const before = this.kept?.cart ?? null;
                return {
                    ...loaded,
                    before,
                    isLeftAlone: false,
                    wish: plan(before),
                };
            }
            this.receive(loaded);
        }
        const before = this.kept?.cart ?? null;
        const wish = plan(before);
        if (wish === null) {
            return {
                before,
                isLeftAlone: false,
                kept: undefined,
                problem: null,
                wish,
            };
        }
        const attempt = this.attemptFor(wish, before);
        const known = { before: attempt.before, wish };
        const answer = await this.submit(attempt, false);
        const address = unpaidOrderIn(answer);
        if (address === null) {
            return { ...answer, ...known, isLeftAlone: false };
        }
        const choice = await this.askAbout(address);
        if (choice === OrderChoice.Pay) {
            openPrivatePage(address);
        }
        return choice === OrderChoice.Cancel
            ? {
                  ...(await this.submit(attempt, true)),
                  ...known,
                  isLeftAlone: false,
              }
            : { ...answer, ...known, isLeftAlone: true };
    }

    private async submit(
        attempt: Attempt,
        cancelsOrder: boolean,
    ): Promise<CartAnswer> {
        const { key, wish } = attempt;
        this.unanswered = attempt;
        const answer = await inTime(
            () => submitWish(wish, { cancelsOrder, key }),
            LONGEST_WAIT_FOR_ORDER_MS,
        );
        if (answer.problem?.code !== ProblemCode.Busy) {
            this.unanswered = null;
        }
        return answer;
    }

    private askAbout(address: string): Promise<OrderChoice> {
        return new Promise((resolve) => {
            this.askedOrder = {
                address,
                choose: (choice) => {
                    this.askedOrder = null;
                    this.publish();
                    resolve(choice);
                },
            };
            this.publish();
        });
    }

    private receiveFromPage(loaded: CartAnswer): void {
        this.receive(loaded);
        if (loaded.kept && isLastDay(loaded.kept.keptUntil)) {
            this.readAgain();
        }
    }

    private receive({ kept, problem }: CartAnswer): void {
        if (kept === undefined) {
            this.hasToRead ||= problem?.code === ProblemCode.Busy;
        } else {
            this.kept = kept;
            this.hasToRead = false;
            this.orderAddress =
                kept === null &&
                problem?.code === ProblemCode.CartAlreadyOrdered
                    ? problem.values.address
                    : null;
            this.keepCookie();
        }
        this.publish();
    }

    private keepCookie(): void {
        if (this.kept === null) {
            this.seenCookie = null;
            return;
        }
        const { cart, keptUntil } = this.kept;
        writeCookie(
            COUNT_COOKIE,
            encodeURIComponent(countMark(cart)),
            Math.max(0, keptUntil - Math.floor(Date.now() / 1000)),
        );
        this.seenCookie = readCountCookie();
    }

    private tell(
        { before, isLeftAlone, problem, wish }: Outcome,
        isReplaced: boolean,
    ): void {
        if (
            wish === null ||
            isLeftAlone ||
            (problem !== null && isReplaced)
        ) {
            return;
        }
        if (problem?.code === ProblemCode.CartAlreadyOrdered) {
            openPrivatePage(problem.values.address);
            return;
        }
        if (this.hasToRead) {
            this.readAgain();
        }
        const after = this.kept?.cart ?? null;
        for (const listener of this.listeners) {
            try {
                listener({ after, before, problem, wish });
            } catch (error) {
                reportError(error);
            }
        }
    }

    private publish(): void {
        const cart = this.kept?.cart ?? null;
        const amounts = new Map<Id, number>();
        for (const { dishId, id, pieces } of cart?.lines ?? []) {
            amounts.set(
                dishId,
                (amounts.get(dishId) ?? 0) +
                    (this.wishedPieces.get(id) ?? pieces),
            );
        }
        for (const [dishId, wished] of this.wishedDishes) {
            amounts.set(dishId, this.amountOf(wished));
        }
        this.snapshot = {
            amounts,
            askedOrder: this.askedOrder,
            busyIds: this.running.flatMap(({ ids }) => ids),
            cart,
            changesDishes: this.running.some(
                ({ kind }) => kind === RunningKind.Dishes,
            ),
            count: this.hasToRead
                ? countIn(this.seenCookie)
                : (cart?.count ?? 0),
            isChanging: this.running.some(
                ({ kind }) => kind !== RunningKind.Reading,
            ),
            isWaiting: this.queue.isRunning,
            orderAddress: this.orderAddress,
            wishedPieces: new Map(this.wishedPieces),
        };
        this.watchers.forEach((tell) => {
            tell();
        });
    }
}

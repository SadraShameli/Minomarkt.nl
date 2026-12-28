import { ProblemCode } from '@minomarkt/shared/problems';
import type { ActionKey, Id } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { LONGEST_AMOUNT } from '@minomarkt/shared/values/lengths';

import { readCookie, writeCookie } from '~/features/consent/choice';
import { openPrivatePage } from '~/features/measuring';
import type { OrderAnswer, SeenLine } from '~/features/menu';
import { answerInTime, LONGEST_WAIT_FOR_ORDER_MS } from '~/lib/answer-in-time';

import { type CartAnswer, isLastDay, type KeptCart } from './cart-answer';
import type { CartEvent, CartWish } from './cart-wishes';
import { ChangeQueue } from './change-queue';
import { COUNT_COOKIE, countIn, countMark } from './count-cookie';
import { type PendingWish, provisionalCart } from './provisional-cart';
import { askCart, submitWish } from './server/cart-actions';
import { WishKind } from './wish-kind';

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
    readonly count: number;
    readonly isChanging: boolean;
    readonly isWaiting: boolean;
    readonly orderAddress: string | null;
    readonly shown: CartView | null;
    readonly startedWith: CartAnswer | null;
    readonly waitsForGoods: boolean;
    readonly waitsForTotal: boolean;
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

interface Running {
    readonly ids: readonly Id[];
    readonly isReading: boolean;
}

const READING = 'read';

const NOTHING_KNOWN: CartSnapshot = {
    amounts: new Map(),
    askedOrder: null,
    busyIds: [],
    cart: null,
    count: 0,
    isChanging: false,
    isWaiting: false,
    orderAddress: null,
    shown: null,
    startedWith: null,
    waitsForGoods: false,
    waitsForTotal: false,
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
    if (difference === 0) {
        return null;
    }
    const line = cart?.lines.findLast((one) => one.dishId === dishId);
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
        case WishKind.AddDish: {
            return `${wish.kind}:${wish.order.dishId}`;
        }
        case WishKind.RemoveLine: {
            return wish.lineId;
        }
        case WishKind.RemovePackage: {
            return wish.packageKey;
        }
        default: {
            return wish.kind;
        }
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

    private owner: Id | null = null;

    private readonly queue = new ChangeQueue<Outcome>({
        answered: (outcome, isReplaced) => {
            this.keep(outcome);
            if (outcome.wish !== null) {
                this.pending.delete(outcome.wish);
            }
            if (isReplaced) {
                this.publish();
            }
            this.tell(outcome, isReplaced);
        },
        isRefused: ({ problem, wish }) => problem !== null && wish !== null,
    });

    private readonly pending = new Map<CartWish, SeenLine | null>();

    private running: Running[] = [];

    private seenCookie: string | null = null;

    private snapshot = NOTHING_KNOWN;

    private startedWith: CartAnswer | null = null;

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

    public standOnPageOf(owner: Id | null): () => void {
        this.owner = owner;
        return () => {
            this.owner = null;
        };
    }

    public take(loaded: CartAnswer): void {
        if (!this.queue.isRunning) {
            this.receiveFromPage(loaded);
        }
    }

    public startWith(loaded: CartAnswer): void {
        this.startedWith = loaded;
        this.publish();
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
        seen: SeenLine | null = null,
    ): Promise<OrderAnswer> {
        this.pending.set(wish, seen);
        return this.follow(
            { ids: busyIds, isReading: false },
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

    public wantPackage(packageKey: Id, pieces: number): Promise<OrderAnswer> {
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
            { ids: [dishId], isReading: false },
            this.queue.want({
                name: dishId,
                send: () =>
                    this.send((cart) => {
                        wished.alreadyThere ??= amountIn(cart, dishId);
                        this.settleStart(dishId, wished.alreadyThere);
                        return planDish(dishId, this.amountOf(wished), cart);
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
        if (this.running.some(({ isReading }) => isReading)) {
            return;
        }
        void this.follow(
            { ids: [], isReading: true },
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
        return wish?.kind === WishKind.AddDish && wish.order.dishId === dishId;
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
            { ids: [id], isReading: false },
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
            const loaded = await inTime(() => askCart(this.owner));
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
            () => submitWish({ cancelsOrder, key, owner: this.owner, wish }),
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

    private receive(answer: CartAnswer): void {
        this.keep(answer);
        this.publish();
    }

    private keep({ kept, problem }: CartAnswer): void {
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
        if (wish === null || isLeftAlone || (problem !== null && isReplaced)) {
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

    private wishOf(id: Id, pieces: number): CartWish {
        return this.kept?.cart.packages.some(({ key }) => key === id)
            ? {
                  change: { packageKey: id, pieces },
                  kind: WishKind.ChangePackage,
              }
            : { change: { lineId: id, pieces }, kind: WishKind.ChangeLine };
    }

    private addingOf(dishId: Id): number {
        if (this.hasToRead && this.kept === null) {
            return 0;
        }
        return [...this.pending.keys()]
            .filter((wish) => wish.kind === WishKind.AddDish)
            .filter(({ order }) => order.dishId === dishId)
            .reduce((sum, { order }) => sum + order.pieces, 0);
    }

    private allPending(cart: CartView | null): PendingWish[] {
        const wishes: PendingWish[] = [
            ...[...this.pending].map(([wish, seen]) => ({ seen, wish })),
            ...[...this.wishedPieces].map(([id, pieces]) => ({
                seen: null,
                wish: this.wishOf(id, pieces),
            })),
        ];
        const before = provisionalCart(cart, wishes).cart;
        for (const [dishId, wished] of this.wishedDishes) {
            const wish = planDish(
                dishId,
                this.amountOf(wished) - this.addingOf(dishId),
                before,
            );
            if (wish !== null) {
                wishes.push({ seen: null, wish });
            }
        }
        return wishes;
    }

    private publish(): void {
        const cart = this.kept?.cart ?? null;
        const pending = this.allPending(cart);
        const {
            addedPieces,
            cart: shown,
            knowsGoods,
            knowsTotal,
        } = provisionalCart(cart, pending);
        const amounts = new Map<Id, number>();
        const dishIds = [
            ...(shown?.lines ?? []).map(({ dishId }) => dishId),
            ...[...this.pending.keys()].flatMap((wish) =>
                wish.kind === WishKind.AddDish ? [wish.order.dishId] : [],
            ),
        ];
        for (const dishId of new Set(dishIds)) {
            amounts.set(
                dishId,
                amountIn(shown, dishId) + this.addingOf(dishId),
            );
        }
        for (const [dishId, wished] of this.wishedDishes) {
            amounts.set(dishId, this.amountOf(wished));
        }
        const isWaiting = this.queue.isRunning;
        this.snapshot = {
            amounts,
            askedOrder: this.askedOrder,
            busyIds: this.running.flatMap(({ ids }) => ids),
            cart,
            count: Math.max(
                0,
                addedPieces +
                    (this.hasToRead
                        ? countIn(this.seenCookie)
                        : (cart?.count ?? 0)),
            ),
            isChanging: this.running.some(({ isReading }) => !isReading),
            isWaiting,
            orderAddress: this.orderAddress,
            shown,
            startedWith: this.startedWith,
            waitsForGoods: !knowsGoods,
            waitsForTotal: isWaiting && !knowsTotal,
        };
        for (const tell of this.watchers) {
            tell();
        }
    }
}

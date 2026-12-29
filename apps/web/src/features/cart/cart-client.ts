import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { ActionKey, Id } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import type { Locale } from '@minomarkt/shared/values/locale';
import type { DepositMode } from '@minomarkt/shared/values/order';
import {
    hashKey,
    MutationObserver,
    type QueryClient,
} from '@tanstack/react-query';

import { readCookie, writeCookie } from '~/features/consent/choice';
import { openPrivatePage } from '~/features/measuring';
import type { OrderAnswer, SeenItem } from '~/features/menu';
import {
    answerInTime,
    LONGEST_WAIT_FOR_ORDER_MS,
    LONGEST_WAIT_MS,
} from '~/lib/answer-in-time';
import { inTime } from '~/lib/in-time';
import { OTHER_PERSON, SiteRefusal } from '~/lib/query/ask-site';
import { queryKeys } from '~/lib/query/query-keys';
import { SIGNED_IN_MARKER } from '~/lib/signed-in-marker';

import { type CartAnswer, isLastDay, type KeptCart } from './cart-answer';
import {
    amountIn,
    isNewId,
    newId,
    planDish,
    wholeAmount,
    withRealIds,
} from './cart-plan';
import {
    type AmountPress,
    type CartPress,
    type DishAmountPress,
    isCartPress,
    nameOfPress,
    nameOfWish,
    PressKind,
    type WishPress,
} from './cart-press';
import type { ReadCart } from './cart-shape';
import {
    type AskedOrder,
    type CartSnapshot,
    cartState,
    NOTHING_KNOWN,
    OrderChoice,
} from './cart-state';
import type { CartEvent, CartWish } from './cart-wishes';
import type * as CartWork from './cart-work';
import { ChangeQueue } from './change-queue';
import { COUNT_COOKIE, countIn, countMark } from './count-cookie';
import { submitWish } from './server/cart-actions';
import { VISIT_COOKIE } from './welcome/visit-cookie';
import { WishKind } from './wish-kind';

interface Outcome extends CartAnswer {
    readonly before: CartView | null;
    readonly isLeftAlone: boolean;
    readonly presses: readonly CartPress[];
    readonly wish: CartWish | null;
}

type Sent = Omit<Outcome, 'presses'>;

interface Attempt {
    readonly before: CartView | null;
    readonly key: ActionKey;
    readonly owner: Id | null;
    readonly wish: CartWish;
}

type AgainWish = Extract<CartWish, { kind: typeof WishKind.OrderAgain }>;

type Plan = (cart: CartView | null) => CartWish | null;

const SAVING = 'details';

const SIGNS_OF_USE = [
    'keydown',
    'pointerdown',
    'pointermove',
    'touchstart',
    'wheel',
] as const;

const NO_ANSWER: CartAnswer = {
    kept: undefined,
    problem: { code: ProblemCode.Busy, values: {} },
};

const NOT_FOR_THIS_PERSON: Sent = {
    before: null,
    isLeftAlone: true,
    kept: undefined,
    problem: {
        code: ProblemCode.ChangedMeanwhile,
        values: { at: null, person: null, start: null, state: null },
    },
    wish: null,
};

function readCountCookie(): string | null {
    return readCookie(document.cookie, COUNT_COOKIE);
}

function readSession(): string | null {
    return readCookie(document.cookie, SIGNED_IN_MARKER);
}

function markOf(kept: KeptCart | null | undefined): string | null {
    return kept ? encodeURIComponent(countMark(kept.cart)) : null;
}

function isSameWish(one: CartWish, other: CartWish): boolean {
    return JSON.stringify(one) === JSON.stringify(other);
}

function unpaidOrderIn({ kept, problem }: CartAnswer): string | null {
    return problem?.code === ProblemCode.CartAlreadyOrdered && kept
        ? problem.values.address
        : null;
}

export class CartClient {
    private readonly answered = new WeakSet<CartPress>();

    private askedOrder: AskedOrder | null = null;

    private readonly changeKey: readonly string[];

    private hasFailed = false;

    private hasToRead = false;

    private isHeld = false;

    private readonly listeners = new Set<(event: CartEvent) => void>();

    private owner: Id | null = null;

    private readonly realIds = new Map<Id, Id>();

    private readonly shownKeys = new Map<Id, Id>();

    private readonly queryKey: ReturnType<typeof queryKeys.cart>;

    private readonly queue = new ChangeQueue<Outcome>({
        answered: (outcome, isReplaced) => {
            for (const press of outcome.presses) {
                this.answered.add(press);
            }
            this.forgetStarts();
            this.learnIds(outcome);
            this.keep(outcome);
            this.publish();
            this.tell(outcome, isReplaced);
        },
        isRefused: ({ problem, wish }) => problem !== null && wish !== null,
    });

    private readonly seenLater = new WeakMap<CartPress, SeenItem>();

    private seenCookie: string | null = null;

    private seenSession: string | null = null;

    private snapshot = NOTHING_KNOWN;

    private turn = 0;

    private readonly starts = new Map<Id, number | null>();

    private unanswered: Attempt | null = null;

    private readonly waiting = new Map<string, CartPress[]>();

    private readonly watchers = new Set<() => void>();

    private work: typeof CartWork | null = null;

    public constructor(
        private readonly queries: QueryClient,
        locale: Locale,
        private readonly depositMode: DepositMode | null,
    ) {
        this.queryKey = queryKeys.cart(locale);
        this.changeKey = queryKeys.cartChange(locale);
        queries.setQueryDefaults(this.queryKey, {
            gcTime: Infinity,
            networkMode: 'always',
            retry: false,
            staleTime: 0,
        });
    }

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
        const look = (): void => {
            if (document.visibilityState === 'visible') {
                this.followCookie();
                this.renew();
            }
        };
        const hurry = (): void => {
            this.queue.hurry();
        };
        const cartHash = hashKey(this.queryKey);
        const changeHash = hashKey(this.changeKey);
        const stopReading = this.queries
            .getQueryCache()
            .subscribe(({ query }) => {
                if (query.queryHash === cartHash) {
                    this.publish();
                }
            });
        const stopChanging = this.queries
            .getMutationCache()
            .subscribe(({ mutation }) => {
                const key = mutation?.options.mutationKey;
                if (key && hashKey(key) === changeHash) {
                    this.publish();
                }
            });
        window.addEventListener('focus', follow, { signal });
        window.addEventListener('pageshow', follow, { signal });
        window.addEventListener('pagehide', hurry, { signal });
        document.addEventListener('visibilitychange', look, { signal });
        for (const sign of SIGNS_OF_USE) {
            window.addEventListener(sign, this.prepare, {
                once: true,
                passive: true,
                signal,
            });
        }
        this.publish();
        return () => {
            ended.abort();
            stopReading();
            stopChanging();
        };
    }

    public standOnPageOf(owner: Id | null): () => void {
        this.owner = owner;
        return () => {
            this.owner = null;
        };
    }

    public awaitPage(): void {
        if (this.isOfOther) {
            this.forgetPerson();
        }
        if (this.queue.isRunning) {
            return;
        }
        this.hasToRead = true;
        this.seenCookie = readCountCookie();
        this.seenSession = readSession();
        this.publish();
    }

    public open(loaded: CartAnswer): void {
        queueMicrotask(() => {
            if (this.queue.isRunning) {
                return;
            }
            const cookie = readCountCookie();
            const mark = markOf(loaded.kept);
            if (
                loaded.kept === undefined ||
                mark !== cookie ||
                mark !== markOf(this.kept)
            ) {
                this.readAgain();
                return;
            }
            this.seenCookie = cookie;
            this.seenSession = readSession();
            this.hasToRead = false;
            this.publish();
            this.prolong(loaded);
        });
    }

    public hold(): () => void {
        this.isHeld = true;
        void this.queries.cancelQueries({ queryKey: this.queryKey });
        return () => {
            this.isHeld = false;
        };
    }

    public async follow<Answer extends { readonly cart: ReadCart }>(
        ask: () => Promise<Answer>,
    ): Promise<Answer> {
        const { turn } = this;
        const answer = await ask();
        if (turn === this.turn && !this.isHeld) {
            this.take(answer.cart);
        }
        return answer;
    }

    public async save(
        send: () => Promise<CartAnswer>,
    ): Promise<CartAnswer & { readonly before: CartView | null }> {
        this.turn += 1;
        if (!this.queue.isRunning) {
            void this.queries.cancelQueries({ queryKey: this.queryKey });
        }
        return this.queue.run({
            name: SAVING,
            send: async () => ({
                ...(await send().catch(() => NO_ANSWER)),
                before: this.cart,
                isLeftAlone: false,
                presses: [],
                wish: null,
            }),
        });
    }

    public take(answer: CartAnswer): void {
        if (!this.queue.isRunning) {
            this.keep(answer);
            this.publish();
            this.prolong(answer);
        }
    }

    public change(
        wish: CartWish,
        ids: readonly Id[] = [],
        seen: Promise<SeenItem> | SeenItem | null = null,
        owner = this.owner,
    ): Promise<OrderAnswer> {
        const isLate = seen instanceof Promise;
        const press: WishPress = {
            ids,
            key: crypto.randomUUID(),
            kind: PressKind.Wish,
            seen: isLate ? null : seen,
            wish,
        };
        if (isLate) {
            void this.seeLater(press, seen);
        }
        const name = nameOfWish(wish);
        const presses = [...this.takeWaiting(name), press];
        return this.press(press, () =>
            this.queue.run({
                name,
                send: async () => ({
                    ...(await this.send(
                        (cart) => this.planWish(wish, cart),
                        owner,
                    )),
                    presses,
                }),
            }),
        );
    }

    public async orderAgain(
        wish: AgainWish,
        seen: Promise<SeenItem>,
        owner: Id | null,
    ): Promise<boolean> {
        const answer = await this.change(wish, [], seen, owner);
        return !isProblem(answer) || answer.code !== ProblemCode.Busy;
    }

    public wantLine(lineId: Id, pieces: number): Promise<OrderAnswer> {
        return this.wantPieces(lineId, pieces, (cart) => {
            const change = { lineId: this.realId(lineId), pieces };
            const line = cart?.lines.find(({ id }) => id === change.lineId);
            return isNewId(change.lineId) || line?.pieces === pieces
                ? null
                : { change, kind: WishKind.ChangeLine };
        });
    }

    public wantPackage(packageKey: Id, pieces: number): Promise<OrderAnswer> {
        return this.wantPieces(packageKey, pieces, (cart) => {
            const change = { packageKey: this.realId(packageKey), pieces };
            const copy = cart?.packages.find(
                ({ key }) => key === change.packageKey,
            );
            return isNewId(change.packageKey) || copy?.pieces === pieces
                ? null
                : { change, kind: WishKind.ChangePackage };
        });
    }

    public wantDish(
        dishId: Id,
        amount: number,
        seen: SeenItem | null = null,
    ): Promise<OrderAnswer> {
        if (!this.starts.has(dishId)) {
            const isUnknown = this.hasToRead && this.kept === undefined;
            this.starts.set(
                dishId,
                isUnknown && !this.isAddingUnanswered(dishId) ? null : 0,
            );
        }
        if (amountIn(this.cart, dishId) === 0) {
            this.realIds.delete(newId(dishId));
        }
        const press: DishAmountPress = {
            amount,
            dishId,
            key: crypto.randomUUID(),
            kind: PressKind.DishAmount,
            seen,
        };
        return this.want(press, (cart) => {
            const start = this.starts.get(dishId) ?? amountIn(cart, dishId);
            this.starts.set(dishId, start);
            return planDish(dishId, wholeAmount(amount, start), cart);
        });
    }

    public readAgain(): void {
        this.hasToRead = true;
        if (!this.queue.isRunning) {
            void this.ask();
        }
        this.publish();
    }

    public followCookie(): void {
        if (this.isOfOther) {
            this.forgetPerson();
        }
        const cookie = readCountCookie();
        const session = readSession();
        const isSamePerson = session === this.seenSession;
        if (
            this.queue.isRunning ||
            this.isHeld ||
            (cookie === this.seenCookie && isSamePerson)
        ) {
            return;
        }
        this.seenSession = session;
        if (cookie === null) {
            const address = this.kept?.cart.openOrder?.address;
            this.take({
                kept: null,
                problem:
                    address === undefined
                        ? null
                        : {
                              code: ProblemCode.CartAlreadyOrdered,
                              values: { address },
                          },
            });
        } else if (cookie === markOf(this.kept) && isSamePerson) {
            this.seenCookie = cookie;
        } else {
            this.readAgain();
        }
    }

    public settled(): Promise<boolean> {
        this.queue.hurry();
        return this.queue.settled();
    }

    private get answersRead(): number {
        const known = this.queries.getQueryState<ReadCart>(this.queryKey);
        return known?.dataUpdateCount ?? 0;
    }

    private get isOfOther(): boolean {
        return this.seenSession !== null && !this.isSameSession;
    }

    private get isSameSession(): boolean {
        return readSession() === this.seenSession;
    }

    private get kept(): KeptCart | null | undefined {
        return this.queries.getQueryData<ReadCart>(this.queryKey)?.kept;
    }

    private get cart(): CartView | null {
        return this.kept?.cart ?? null;
    }

    private get pressed(): CartPress[] {
        return this.queries
            .getMutationCache()
            .findAll({
                exact: true,
                mutationKey: this.changeKey,
                status: 'pending',
            })
            .flatMap(({ state }) => {
                const press: unknown = state.variables;
                return isCartPress(press) && !this.answered.has(press)
                    ? [press]
                    : [];
            });
    }

    private readonly prepare = (): void => {
        if (this.work === null) {
            void this.loadWork();
        }
    };

    private readonly realId = (id: Id): Id => this.realIds.get(id) ?? id;

    private planWish(wish: CartWish, cart: CartView | null): CartWish | null {
        const real = withRealIds(wish, this.realId);
        switch (real.kind) {
            case WishKind.ChangeLine: {
                return isNewId(real.change.lineId) ? null : real;
            }
            case WishKind.ChangePackage: {
                return isNewId(real.change.packageKey) ? null : real;
            }
            case WishKind.RemoveLine: {
                return isNewId(real.lineId) ? null : real;
            }
            case WishKind.RemovePackage: {
                return isNewId(real.packageKey) ? null : real;
            }
            default: {
                return cart === null && real.kind === WishKind.RememberWelcome
                    ? null
                    : real;
            }
        }
    }

    private learnIds({ before, kept, presses, wish }: Outcome): void {
        const after = kept?.cart;
        if (!after || wish === null || this.work === null) {
            return;
        }
        for (const { hasStood, realId, shownId } of this.work.addedIds(
            presses,
            wish,
            before,
            after,
            (press) => this.seenLater.get(press) ?? null,
        )) {
            this.realIds.set(shownId, realId);
            if (!hasStood && !this.shownKeys.has(realId)) {
                this.shownKeys.set(realId, shownId);
            }
        }
    }

    private forgetPerson(): void {
        this.turn += 1;
        this.hasToRead = true;
        this.unanswered = null;
        this.seenCookie = readCountCookie();
        for (const press of this.pressed) {
            this.answered.add(press);
        }
        this.askedOrder?.choose(OrderChoice.Stay);
        void this.queries.cancelQueries({ queryKey: this.queryKey });
        this.queries.removeQueries({ queryKey: this.queryKey });
        this.publish();
    }

    private prolong({ kept }: CartAnswer): void {
        if (kept && isLastDay(kept.keptUntil)) {
            this.readAgain();
        }
    }

    private renew(): void {
        if (
            this.kept &&
            !this.hasToRead &&
            !this.isHeld &&
            !this.queue.isRunning
        ) {
            void this.ask();
        }
    }

    private async ask(): Promise<boolean> {
        const session = readSession();
        const { seenSession } = this;
        const { answersRead } = this;
        this.hasFailed = false;
        this.seenCookie = readCountCookie();
        await this.queries
            .query<ReadCart>({
                queryFn: async ({ signal }) => {
                    const { askCartNow } = await import('./ask-cart');
                    const answer = await inTime(
                        askCartNow(this.owner, signal),
                        LONGEST_WAIT_MS,
                    );
                    signal.throwIfAborted();
                    if (readSession() !== session) {
                        throw new SiteRefusal(OTHER_PERSON);
                    }
                    this.hasToRead = false;
                    return answer;
                },
                queryKey: this.queryKey,
            })
            .catch(() => undefined);
        if (seenSession !== this.seenSession) {
            return false;
        }
        const hasCome = this.answersRead > answersRead;
        this.hasFailed = !hasCome;
        if (hasCome) {
            this.keepCookie();
        }
        this.publish();
        if (!this.isSameSession) {
            this.followCookie();
        }
        return hasCome;
    }

    private async loadWork(): Promise<void> {
        try {
            this.work = await import('./cart-work');
            this.publish();
        } catch (error) {
            reportError(error);
        }
    }

    private async seeLater(
        press: CartPress,
        seeing: Promise<SeenItem>,
    ): Promise<void> {
        try {
            this.seenLater.set(press, await seeing);
            this.publish();
        } catch {
            return;
        }
    }

    private takeWaiting(name: string): CartPress[] {
        const presses = this.waiting.get(name) ?? [];
        this.waiting.delete(name);
        return presses;
    }

    private wantPieces(
        id: Id,
        pieces: number,
        plan: Plan,
    ): Promise<OrderAnswer> {
        const press: AmountPress = {
            id,
            key: crypto.randomUUID(),
            kind: PressKind.Amount,
            pieces,
        };
        return this.want(press, plan);
    }

    private want(
        press: AmountPress | DishAmountPress,
        plan: Plan,
    ): Promise<OrderAnswer> {
        const name = nameOfPress(press);
        this.waiting.set(name, [...(this.waiting.get(name) ?? []), press]);
        return this.press(press, () =>
            this.queue.want({
                name,
                send: async () => {
                    const presses = this.takeWaiting(name);
                    return { ...(await this.send(plan)), presses };
                },
            }),
        );
    }

    private async press(
        press: CartPress,
        send: () => Promise<Outcome>,
    ): Promise<OrderAnswer> {
        this.turn += 1;
        this.prepare();
        if (!this.queue.isRunning && !this.hasToRead) {
            void this.queries.cancelQueries({ queryKey: this.queryKey });
        }
        let giveAnswer: (answer: OrderAnswer) => void = () => undefined;
        const answering = new Promise<OrderAnswer>((resolve) => {
            giveAnswer = resolve;
        });
        const mutation = new MutationObserver<OrderAnswer, Error, CartPress>(
            this.queries,
            {
                gcTime: 0,
                mutationFn: () => answering,
                mutationKey: this.changeKey,
                networkMode: 'always',
                retry: false,
            },
        );
        const ending = mutation.mutate(press);
        const { problem } = await send();
        const answer = problem ??
            this.cart ?? { code: ProblemCode.CartEmpty, values: {} };
        giveAnswer(answer);
        await ending;
        mutation.reset();
        if (!this.queue.isRunning) {
            if (this.isOfOther) {
                this.followCookie();
            } else if (this.hasToRead) {
                this.readAgain();
            }
        }
        this.publish();
        return answer;
    }

    private isAddingUnanswered(dishId: Id): boolean {
        const wish = this.unanswered?.wish;
        return wish?.kind === WishKind.AddDish && wish.order.dishId === dishId;
    }

    private forgetStarts(): void {
        const wanted = new Set(
            this.pressed.flatMap((press) =>
                press.kind === PressKind.DishAmount ? [press.dishId] : [],
            ),
        );
        for (const dishId of this.starts.keys()) {
            if (!wanted.has(dishId)) {
                this.starts.delete(dishId);
            }
        }
    }

    private attemptFor(wish: CartWish, before: CartView | null): Attempt {
        return this.unanswered && isSameWish(this.unanswered.wish, wish)
            ? this.unanswered
            : { before, key: crypto.randomUUID(), owner: this.owner, wish };
    }

    private async send(plan: Plan, owner = this.owner): Promise<Sent> {
        if (this.isOfOther) {
            return NOT_FOR_THIS_PERSON;
        }
        if (this.hasToRead && !(await this.ask())) {
            const before = this.cart;
            return {
                ...NO_ANSWER,
                before,
                isLeftAlone: false,
                wish: plan(before),
            };
        }
        const before = this.cart;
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
        const attempt = { ...this.attemptFor(wish, before), owner };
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
        const { key, owner, wish } = attempt;
        this.unanswered = attempt;
        const given = await answerInTime(
            () => submitWish({ cancelsOrder, key, owner, wish }),
            LONGEST_WAIT_FOR_ORDER_MS,
        );
        const answer = typeof given === 'string' ? NO_ANSWER : given;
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

    private keep({ kept, problem }: CartAnswer): void {
        if (this.isOfOther) {
            return;
        }
        if (kept === undefined) {
            this.hasToRead ||= problem?.code === ProblemCode.Busy;
            return;
        }
        this.hasFailed = false;
        this.hasToRead = false;
        this.queries.setQueryData<ReadCart>(this.queryKey, {
            kept,
            problem: kept === null ? problem : null,
        });
        this.keepCookie();
    }

    private keepCookie(): void {
        const { kept } = this;
        if (!kept) {
            this.seenCookie = readCountCookie();
            return;
        }
        writeCookie(
            COUNT_COOKIE,
            encodeURIComponent(countMark(kept.cart)),
            Math.max(0, kept.keptUntil - Math.floor(Date.now() / 1000)),
        );
        this.seenCookie = readCountCookie();
    }

    private tell(
        { before, isLeftAlone, problem, told, wish }: Outcome,
        isReplaced: boolean,
    ): void {
        if (wish === null || isLeftAlone || (problem !== null && isReplaced)) {
            return;
        }
        if (problem?.code === ProblemCode.CartAlreadyOrdered) {
            openPrivatePage(problem.values.address);
            return;
        }
        const after = this.cart;
        for (const listener of this.listeners) {
            try {
                listener({ after, before, problem, told, wish });
            } catch (error) {
                reportError(error);
            }
        }
    }

    private publish(): void {
        const known = this.queries.getQueryState<ReadCart>(this.queryKey);
        const { cookie } = document;
        const isGuest = readCookie(cookie, SIGNED_IN_MARKER) === null;
        this.snapshot = cartState({
            askedOrder: this.askedOrder,
            cookieCount: countIn(this.seenCookie),
            depositMode: this.depositMode,
            hasFailed: this.hasFailed,
            isReading: this.hasToRead && known?.fetchStatus === 'fetching',
            isUnknown: this.hasToRead,
            mayGetWelcome: readCookie(cookie, VISIT_COOKIE) !== null,
            mayHoldMore: !isGuest && !known?.data?.kept,
            presses: this.pressed,
            read: known?.data,
            realId: this.realId,
            seenOf: (press) => this.seenLater.get(press) ?? press.seen,
            shownKeys: this.shownKeys,
            starts: this.starts,
            workOut: this.work?.provisionalCart ?? null,
        });
        for (const tell of this.watchers) {
            tell();
        }
    }
}

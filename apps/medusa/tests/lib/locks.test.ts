import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createMedusaContainer,
    MedusaError,
    Modules,
} from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import { DocumentKind } from '@minomarkt/shared/values/order';
import { FormKind } from '@minomarkt/shared/values/requests';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    holdCatalogueLonger,
    SmallLock,
    underCatalogueLock,
    underSmallLock,
    withCartLock,
    withCatalogueLock,
    withOrderLock,
} from '~/lib/locks';
import { readProblem } from '~/lib/problem';

const ORDER = 'order_invented';
const CART = 'cart_invented';
const LONGER_THAN_THE_WAIT = 31_000;

interface Ids {
    orderId: string;
    cartId: string;
}

const IDS: Ids = { orderId: ORDER, cartId: CART };

class PretendLocks {
    readonly holders = new Map<string, string>();

    readonly acquire = vi.fn(
        async (key: string, args: { ownerId: string; expire: number }) => {
            const holder = this.holders.get(key);
            if (holder !== undefined && holder !== args.ownerId) {
                throw new MedusaError(
                    MedusaError.Types.CONFLICT,
                    `Failed to acquire lock for key "${key}"`,
                );
            }
            this.holders.set(key, args.ownerId);
        },
    );

    readonly release = vi.fn(
        async (keys: string[], args: { ownerId: string }) =>
            keys.every(
                (key) =>
                    this.holders.get(key) === args.ownerId &&
                    this.holders.delete(key),
            ),
    );

    readonly execute = vi.fn(
        async (_key: string, work: () => Promise<unknown>) => work(),
    );
}

let locks: PretendLocks;
let scope: MedusaContainer;
let work: () => Promise<string>;

const doWork = createStep(
    'locks-test-work',
    async () => new StepResponse(await work()),
);

const changeOrder = createWorkflow(
    'locks-test-change-order',
    (input: WorkflowData<Ids>) =>
        new WorkflowResponse(withOrderLock(input.orderId, () => doWork())),
);

const changeBoth = createWorkflow(
    'locks-test-change-both',
    (input: WorkflowData<Ids>) =>
        new WorkflowResponse(
            withCartLock(input.cartId, () =>
                withOrderLock(input.orderId, () => doWork()),
            ),
        ),
);

const changeInside = createWorkflow(
    'locks-test-change-inside',
    (input: WorkflowData<Ids>) =>
        new WorkflowResponse(
            withOrderLock(input.orderId, () =>
                changeOrder.runAsStep({ input }),
            ),
        ),
);

const changeCatalogue = createWorkflow(
    'locks-test-change-catalogue',
    () => new WorkflowResponse(withCatalogueLock(() => doWork())),
);

const holdLonger = createStep(
    'locks-test-hold-longer',
    async ({ ownerId }: { ownerId: string }, { container }) => {
        await holdCatalogueLonger(container, ownerId);
        return new StepResponse(await work());
    },
);

const changeMany = createWorkflow(
    'locks-test-change-many',
    () =>
        new WorkflowResponse(
            withCatalogueLock((ownerId) => holdLonger({ ownerId })),
        ),
);

function ownersOfAcquire(): string[] {
    return locks.acquire.mock.calls.map(([, args]) => args.ownerId);
}

beforeEach(() => {
    locks = new PretendLocks();
    scope = createMedusaContainer();
    scope.register(Modules.LOCKING, asValue(locks));
    work = async () => 'done';
});

afterEach(() => {
    vi.useRealTimers();
});

describe('withOrderLock and withCartLock', () => {
    it('hold the lock during the steps and free it after them', async () => {
        work = async () => (locks.holders.has(ORDER) ? 'held' : 'free');
        const { result } = await changeOrder(scope).run({ input: IDS });
        expect(result).toBe('held');
        expect(locks.holders.size).toBe(0);
        expect(locks.acquire).toHaveBeenCalledWith(
            ORDER,
            expect.objectContaining({ expire: 120 }),
        );
    });

    it('give every run its own owner', async () => {
        await changeOrder(scope).run({ input: IDS });
        await changeOrder(scope).run({ input: IDS });
        const owners = ownersOfAcquire();
        expect(owners).toHaveLength(2);
        expect(new Set(owners).size).toBe(2);
        expect(
            locks.release.mock.calls.map(([, args]) => args.ownerId),
        ).toEqual(owners);
    });

    it('let a second click wait and then see the first', async () => {
        const opened: PromiseWithResolvers<void> = Promise.withResolvers();
        const started: PromiseWithResolvers<void> = Promise.withResolvers();
        let changed = false;
        work = async () => {
            if (changed) {
                return 'already_done';
            }
            started.resolve();
            await opened.promise;
            changed = true;
            return 'done';
        };
        const first = changeOrder(scope).run({ input: IDS });
        await started.promise;
        const second = changeOrder(scope).run({ input: IDS });
        await vi.waitFor(() => {
            expect(locks.acquire).toHaveBeenCalledTimes(2);
        });
        opened.resolve();
        expect((await first).result).toBe('done');
        expect((await second).result).toBe('already_done');
        expect(locks.holders.size).toBe(0);
    });

    it('answer busy when the lock stays taken', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        locks.holders.set(ORDER, 'somebody-else');
        const acquire = locks.acquire.getMockImplementation();
        locks.acquire.mockImplementation(async (key, args) => {
            vi.setSystemTime(Date.now() + LONGER_THAN_THE_WAIT);
            await acquire?.(key, args);
        });
        const error: unknown = await changeOrder(scope)
            .run({ input: IDS })
            .catch((error: unknown) => error);
        expect(readProblem(error)?.code).toBe(ProblemCode.Busy);
        expect(locks.holders.get(ORDER)).toBe('somebody-else');
    });

    it('free the lock when a step fails', async () => {
        work = async () => {
            throw new Error('Invented fault');
        };
        await expect(
            changeOrder(scope).run({ input: IDS }),
        ).rejects.toMatchObject({ message: 'Invented fault' });
        expect(locks.holders.size).toBe(0);
    });

    it('never free the lock of a later run', async () => {
        work = async () => {
            locks.holders.set(ORDER, 'later-run');
            return 'done';
        };
        await changeOrder(scope).run({ input: IDS });
        expect(locks.holders.get(ORDER)).toBe('later-run');
    });

    it('stand together in one workflow, the cart first', async () => {
        const { result } = await changeBoth(scope).run({ input: IDS });
        expect(result).toBe('done');
        expect(locks.acquire.mock.calls.map(([key]) => key)).toEqual([
            CART,
            ORDER,
        ]);
        expect(locks.holders.size).toBe(0);
    });

    it('take no second lock in a workflow that runs as a step', async () => {
        work = async () => (locks.holders.has(ORDER) ? 'held' : 'free');
        const { result } = await changeInside(scope).run({ input: IDS });
        expect(result).toBe('held');
        expect(locks.acquire).toHaveBeenCalledTimes(1);
        expect(locks.release).toHaveBeenCalledTimes(1);
    });
});

describe('withCatalogueLock', () => {
    it('can be held longer by its own owner', async () => {
        await changeMany(scope).run();
        const owners = ownersOfAcquire();
        expect(owners).toHaveLength(2);
        expect(new Set(owners).size).toBe(1);
        expect(locks.holders.size).toBe(0);
    });

    it('is not held longer once another has it', async () => {
        locks.holders.set('catalogue', 'other');
        await expect(holdCatalogueLonger(scope, 'mine')).rejects.toThrow();
    });

    it('is one lock for the whole catalogue', async () => {
        work = async () => (locks.holders.has('catalogue') ? 'held' : 'free');
        const { result } = await changeCatalogue(scope).run();
        expect(result).toBe('held');
        expect(locks.holders.size).toBe(0);
    });
});

it('holds the catalogue for a job as long as for a workflow', async () => {
    expect(await underCatalogueLock(scope, async () => 7)).toBe(7);
    expect(locks.execute).toHaveBeenCalledWith(
        'catalogue',
        expect.any(Function),
        { timeout: 30, expire: 120 },
    );
});

describe('underSmallLock', () => {
    it('waits 30 seconds, holds 10 and gives the answer', async () => {
        const answer = await underSmallLock(
            scope,
            SmallLock.pickup('2027-01-09'),
            async () => 7,
        );
        expect(answer).toBe(7);
        expect(locks.execute).toHaveBeenCalledWith(
            'pickup:2027-01-09',
            expect.any(Function),
            { timeout: 30, expire: 10 },
        );
    });

    it('has the names of the contract', () => {
        expect([
            SmallLock.pickup('2027-01-09'),
            SmallLock.coupon('promo_1'),
            SmallLock.points('cus_1'),
            SmallLock.couponCode('WELKOM'),
            SmallLock.address('hash'),
            SmallLock.document(DocumentKind.Receipt),
            SmallLock.request('req_1'),
            SmallLock.requestSender(FormKind.Catering, 'hash'),
            SmallLock.newsletter('hash'),
            SmallLock.card('order_1', 'chat_1'),
            SmallLock.telegram('chat_1', 'user_1'),
            SmallLock.googleMenu(),
        ]).toEqual([
            'pickup:2027-01-09',
            'coupon:promo_1',
            'points:cus_1',
            'coupon-code:WELKOM',
            'address:hash',
            'document:receipt',
            'request:req_1',
            'request-sender:catering:hash',
            'newsletter:hash',
            'card:order_1:chat_1',
            'telegram:chat_1:user_1',
            'google-menu',
        ]);
    });
});

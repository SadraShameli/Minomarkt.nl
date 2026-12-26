import { createHash } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { Id, Moment } from '@minomarkt/shared/shapes/basics';
import type { OrderPassState } from '@minomarkt/shared/shapes/checkout';
import * as z from 'zod';

const PASS = 'order-pass';
const LONGEST_WAIT_SECONDS = 5;
const WORKS_FOR_SECONDS = 60 * 60;

const OrderPass = z.object({
    codeHash: z.string(),
    staffId: Id,
    until: Moment,
});

export type OrderPass = z.infer<typeof OrderPass>;

export function hashOrderPass(code: string): string {
    return createHash('sha256').update(code).digest('hex');
}

async function readPass(scope: MedusaContainer): Promise<OrderPass | null> {
    const pass = OrderPass.safeParse(
        await scope.resolve(Modules.CACHING).get({ key: PASS }),
    );
    return pass.success && new Date(pass.data.until) > new Date()
        ? pass.data
        : null;
}

async function keepPass(
    scope: MedusaContainer,
    pass: OrderPass,
): Promise<void> {
    const secondsLeft = Math.ceil(
        (new Date(pass.until).getTime() - Date.now()) / 1000,
    );
    if (secondsLeft <= 0) {
        return;
    }
    await scope.resolve(Modules.CACHING).set({
        data: pass,
        key: PASS,
        tags: [],
        ttl: secondsLeft,
    });
}

function underPassLock<Result>(
    scope: MedusaContainer,
    work: () => Promise<Result>,
): Promise<Result> {
    return scope
        .resolve(Modules.LOCKING)
        .execute(PASS, work, { timeout: LONGEST_WAIT_SECONDS });
}

export async function readOrderPass(
    scope: MedusaContainer,
    code: string,
): Promise<OrderPassState> {
    const pass = await readPass(scope);
    return pass?.codeHash === hashOrderPass(code)
        ? { until: pass.until, works: true }
        : { works: false };
}

export async function orderPassWorks(
    scope: MedusaContainer,
    code: string,
): Promise<boolean> {
    return (await readOrderPass(scope, code)).works;
}

export function useOrderPass(
    scope: MedusaContainer,
    code: string,
): Promise<OrderPass | null> {
    return underPassLock(scope, async () => {
        const pass = await readPass(scope);
        if (pass?.codeHash !== hashOrderPass(code)) {
            return null;
        }
        await scope.resolve(Modules.CACHING).clear({ key: PASS });
        return pass;
    });
}

export function putOrderPassBack(
    scope: MedusaContainer,
    pass: OrderPass,
): Promise<void> {
    return underPassLock(scope, async () => {
        if ((await readPass(scope)) === null) {
            await keepPass(scope, pass);
        }
    });
}

export function saveOrderPass(
    scope: MedusaContainer,
    { codeHash, staffId }: Pick<OrderPass, 'codeHash' | 'staffId'>,
): Promise<Moment> {
    return underPassLock(scope, async () => {
        const until = new Date(
            Date.now() + WORKS_FOR_SECONDS * 1000,
        ).toISOString();
        await keepPass(scope, { codeHash, staffId, until });
        if ((await readPass(scope))?.codeHash !== codeHash) {
            throw new Error('The pass for a test order was not saved');
        }
        return until;
    });
}

export function removeOrderPass(
    scope: MedusaContainer,
    codeHash: string,
): Promise<void> {
    return underPassLock(scope, async () => {
        if ((await readPass(scope))?.codeHash === codeHash) {
            await scope.resolve(Modules.CACHING).clear({ key: PASS });
        }
    });
}

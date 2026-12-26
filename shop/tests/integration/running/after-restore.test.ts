import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Modules } from '@medusajs/framework/utils';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { PaymentState, PayMethod } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { subHours, subMinutes } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { withRedis } from '../../../apps/medusa/src/lib/redis.ts';
import {
    createPayment,
    MollieResult,
} from '../../../apps/medusa/src/modules/mollie/client.ts';
import { PAYMENTS_MODULE } from '../../../apps/medusa/src/modules/payments/index.ts';
import type { PaymentsService } from '../../../apps/medusa/src/modules/payments/service.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import { encryptText } from '../../../apps/medusa/src/modules/system/settings/cipher.ts';
import { readSettings } from '../../../apps/medusa/src/modules/system/settings/read.ts';
import {
    afterRestore,
    NUMBERS_SKIPPED,
} from '../../../apps/medusa/src/workflows/running/after-restore.ts';
import { RESTART_WANTED } from '../../../apps/medusa/src/workflows/system/restart.ts';
import { startMollie } from '../../../infra/local/mollie/server.ts';
import { PaymentChoice } from '../../../infra/local/mollie/store.ts';
import { type StartedShop, startShop } from '../start.ts';

const INVENTED_KEY = `test_${'a'.repeat(30)}`;
const restoredAt = subMinutes(new Date(), 5).toISOString();

let shop: StartedShop;
let mollie: ReturnType<typeof startMollie>;
let hoursBack = 0;

async function payAtMollie(
    attemptId: string,
    orderNumber: string,
    choice: PaymentChoice = PaymentChoice.Paid,
): Promise<string> {
    const made = await createPayment({
        amountCents: 2450,
        attemptId,
        cardToken: null,
        method: PayMethod.Ideal,
        orderId: `order_${orderNumber}`,
        orderNumber,
        returnAddress: 'http://127.0.0.1:9/bestelling',
    });
    if (made.result !== MollieResult.Done) {
        throw new Error(`The pretend Mollie answers ${made.result}.`);
    }
    await fetch(`${mollie.address}/pay/${made.value.id}`, {
        body: new URLSearchParams({ choice }),
        method: 'POST',
        redirect: 'manual',
    });
    return made.value.id;
}

async function nextOrderNumber(): Promise<number> {
    const order = await shop.scope
        .resolve(Modules.ORDER)
        .createOrders({ currency_code: 'eur' });
    return Number(order.display_id);
}

beforeAll(async () => {
    mollie = startMollie({
        file: join(tmpdir(), `mollie-${randomUUID()}.json`),
        now: () => subHours(new Date(), hoursBack),
        port: 0,
    });
    shop = await startShop({
        settings: { MOLLIE_API_ENDPOINT: mollie.address },
    });
    await shop.scope.resolve<SystemService>(SYSTEM_MODULE).createSettings({
        content: {},
        encrypted_keys: { mollieKey: encryptText(INVENTED_KEY) },
        group: SettingGroup.Keys,
    });
});

afterAll(async () => {
    await shop.stop();
    await mollie.stop();
});

describe('after a restore', () => {
    it('the payments that lost their order are named, once', async () => {
        hoursBack = 2;
        await payAtMollie('molpay_before', '1000');
        hoursBack = 0;
        const known = await payAtMollie('molpay_known', '1001');
        await shop.scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .createMolliePayments({
                amount_cents: 2450,
                id: 'molpay_known',
                key: 'invented',
                mollie_id: known,
                order_id: 'order_1001',
                state: PaymentState.Failed,
            });
        const lost = await payAtMollie('molpay_lost', '1002');
        await payAtMollie('molpay_failed', '1003', PaymentChoice.Failed);
        const numberBefore = await nextOrderNumber();
        await withRedis((redis) => redis.set('invented', 'old'));

        for (const _ of [1, 2]) {
            const { result } = await afterRestore(shop.scope).run({
                input: { restoredAt },
            });
            expect(result).toEqual([
                expect.objectContaining({
                    amountCents: 2450,
                    description: 'Bestelling 1002',
                    id: lost,
                }),
            ]);
        }

        const alerts = await shop.scope
            .resolve<SystemService>(SYSTEM_MODULE)
            .listMessages({
                key: { $like: `alert:${AlertKind.RestoreCheck}:%:dashboard` },
            });
        expect(alerts).toHaveLength(1);
        expect(await nextOrderNumber()).toBeGreaterThan(
            numberBefore + NUMBERS_SKIPPED,
        );
    });

    it('Redis is empty, the jobs are on and the programs restart', async () => {
        expect(await withRedis((redis) => redis.get('invented'))).toBeNull();
        expect(
            await withRedis((redis) => redis.get(RESTART_WANTED)),
        ).not.toBeNull();
        expect(
            await readSettings(SettingGroup.Running, { fresh: true }),
        ).toEqual({ jobsStopped: false });
    });
});

import { randomUUID } from 'node:crypto';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { PointsKind } from '@minomarkt/shared/values/order';
import { Channel, Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { z } from 'zod';

import { POINTS_MODULE } from '@minomarkt/medusa/src/modules/points/index';
import type { PointsService } from '@minomarkt/medusa/src/modules/points/service';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import {
    AskedCorrection,
    startCorrectingPoints,
} from '@minomarkt/medusa/src/workflows/customers/correct-points';
import { type StartedShop, startShop } from '../start.ts';
import { makeStaff, problemOf, questionOf } from './invented-owner.ts';
import { makeCustomer, makeOrder } from './invented-people.ts';

let shop: StartedShop;
let points: PointsService;
let owner: StaffPerson;
let customerId: string;
let number = 0;

function ask(changes: Partial<z.input<typeof AskedCorrection>>, person = owner) {
    return startCorrectingPoints(
        shop.scope,
        { channel: Channel.Dashboard, person },
        customerId,
        AskedCorrection.parse({ points: 50, reason: 'Verzonnen', ...changes }),
    );
}

function confirm(confirmation: string, person = owner) {
    return startCorrectingPoints(
        shop.scope,
        { channel: Channel.Dashboard, person },
        customerId,
        { confirmation },
    );
}

function rows() {
    return points.listPointsEntries({ customer_id: customerId });
}

beforeAll(async () => {
    shop = await startShop();
    points = shop.scope.resolve<PointsService>(POINTS_MODULE);
    owner = await makeStaff(shop.scope);
});

afterAll(() => shop?.stop());

beforeEach(async () => {
    number += 1;
    customerId = await makeCustomer(shop.scope, {
        email: `punten-${number}@example.test`,
        first_name: 'Noor',
        last_name: 'Verzonnen',
    });
});

describe('correcting points', () => {
    it('scenario 4: shows the old and new balance, and books one press once', async () => {
        const { code, lines } = await questionOf(ask({}));
        expect(lines).toEqual([
            'Klant: Noor Verzonnen.',
            'Saldo nu: 0 punten.',
            'Nieuw saldo: 50 punten.',
            'Reden: Verzonnen',
        ]);
        expect(await rows()).toEqual([]);
        const answers = await Promise.all([
            problemOf(confirm(code)),
            problemOf(confirm(code)),
        ]);
        expect(answers.map((problem) => problem?.code ?? null)).toEqual(
            expect.arrayContaining([null, ProblemCode.ConfirmationUsed]),
        );
        expect(await rows()).toMatchObject([
            {
                expires_at: null,
                kind: PointsKind.Manual,
                person: owner.id,
                points: 50,
            },
        ]);
        const logs = await shop.scope
            .resolve<StaffService>(STAFF_MODULE)
            .listActionLogs({
                action: StaffAction.PointsCorrect,
                result: ActionResult.Done,
                subject: customerId,
            });
        expect(logs).toHaveLength(1);
        expect(logs[0]?.details).toEqual({ balance: 50, points: 50 });
    });

    it('books once when the answer was lost and it is sent again', async () => {
        const key = randomUUID();
        const { code } = await questionOf(ask({ key }));
        await confirm(code);
        expect(await ask({ key })).toEqual({ balance: 50 });
        expect(await rows()).toHaveLength(1);
    });

    it('scenario 5: keeps both corrections of two owners at once', async () => {
        const second = await makeStaff(shop.scope);
        const [first, other] = await Promise.all([
            questionOf(ask({ points: 30 })),
            questionOf(ask({ points: 20 }, second)),
        ]);
        await Promise.all([
            confirm(first.code),
            confirm(other.code, second),
        ]);
        expect(await rows()).toHaveLength(2);
        expect((await points.readBalance(customerId)).balance).toBe(50);
    });

    it('refuses a result below zero, also when it changed meanwhile', async () => {
        expect((await problemOf(ask({ points: -1 })))?.code).toBe(
            ProblemCode.PointsTooFew,
        );
        await confirm((await questionOf(ask({}))).code);
        const other = await makeStaff(shop.scope);
        const first = await questionOf(ask({ points: -40 }));
        const second = await questionOf(ask({ points: -40 }, other));
        await confirm(first.code);
        expect((await problemOf(confirm(second.code, other)))?.code).toBe(
            ProblemCode.PointsTooFew,
        );
        expect((await points.readBalance(customerId)).balance).toBe(10);
    });

    it('takes an order of this customer and no other', async () => {
        const orderId = await makeOrder(shop.scope, { customerId });
        const { code } = await questionOf(ask({ order: orderId }));
        await confirm(code);
        expect((await rows())[0]?.order_id).toBe(orderId);
        const strange = await makeOrder(shop.scope, {
            email: 'ander@example.test',
        });
        for (const order of ['999999999', strange]) {
            expect(await problemOf(ask({ order }))).toMatchObject({
                code: ProblemCode.DetailsMissing,
                values: { fields: [{ field: 'order' }] },
            });
        }
    });

    it('is refused for staff and for an unknown customer', async () => {
        const member = await makeStaff(shop.scope, Role.Staff);
        const { code } = await questionOf(ask({}));
        expect((await problemOf(confirm(code, member)))?.code).toBe(
            ProblemCode.NotAllowed,
        );
        customerId = 'cus_unknown';
        expect((await problemOf(ask({})))?.code).toBe(ProblemCode.NotFound);
    });
});

import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { readProblem } from '../../../apps/medusa/src/lib/problem.ts';
import {
    askConfirmation,
    useConfirmation,
} from '../../../apps/medusa/src/modules/staff/access/confirm.ts';
import { type StartedShop, startShop } from '../start.ts';

const PERSON: StaffPerson = {
    email: 'invented@example.test',
    id: 'staff_invented',
    name: 'Invented Person',
    role: Role.Staff,
    secondStepDone: true,
    telegramNumbers: [],
    userId: 'user_invented',
};

const CONTENT = { note: "Wat? 'Zo'", orderId: 'order_invented' };

let shop: StartedShop;

async function ask(subject: string | null): Promise<string> {
    const error: unknown = await askConfirmation(
        shop.scope,
        PERSON,
        StaffAction.OrderCancel,
        CONTENT,
        [],
        { subject },
    ).catch((thrown: unknown) => thrown);
    const problem = readProblem(error);
    if (problem?.code !== ProblemCode.NeedsConfirmation) {
        throw error;
    }
    return problem.values.code;
}

async function pressAll(codes: readonly string[]): Promise<unknown[]> {
    const presses = await Promise.allSettled(
        codes.map((code) =>
            useConfirmation(shop.scope, PERSON, code, {
                action: StaffAction.OrderCancel,
                channel: Channel.Dashboard,
            }),
        ),
    );
    return presses.flatMap((press) =>
        press.status === 'fulfilled' ? [press.value] : [],
    );
}

beforeAll(async () => {
    shop = await startShop();
});

afterAll(async () => {
    await shop?.stop();
});

describe('a confirmation in the database', () => {
    it('works once for ten presses at the same moment', async () => {
        const code = await ask('1042');
        expect(
            await pressAll(Array.from({ length: 10 }, () => code)),
        ).toEqual([CONTENT]);
    });

    it.each(['1043', null])(
        'leaves one open after eight questions at once about %s',
        async (subject) => {
            const codes = await Promise.all(
                Array.from({ length: 8 }, () => ask(subject)),
            );
            expect(await pressAll(codes)).toHaveLength(1);
        },
    );
});

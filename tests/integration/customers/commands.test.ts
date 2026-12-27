import { POINTS_MODULE } from '@minomarkt/medusa/src/modules/points/index';
import type { PointsService } from '@minomarkt/medusa/src/modules/points/service';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import { runCli } from '@minomarkt/medusa/tests/cli/run-cli';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import { makeStaff } from './invented-owner.ts';
import { makeCustomer, makeOrder } from './invented-people.ts';

const NAME = 'Noor Verzonnen';

let shop: StartedShop;
let owner: StaffPerson;
let member: StaffPerson;
let customerId: string;
let email: string;
let number = 0;

async function run(...rawArgs: string[]): Promise<string> {
    const { exitCode, output } = await runCli(...rawArgs);
    if (exitCode !== 0) {
        throw new Error(output);
    }
    return output;
}

function by({ email: address }: StaffPerson): string[] {
    return ['--person', address];
}

function entries() {
    return shop.scope
        .resolve<PointsService>(POINTS_MODULE)
        .listPointsEntries({ customer_id: customerId });
}

function logs(action: StaffAction, subject: string) {
    return shop.scope
        .resolve<StaffService>(STAFF_MODULE)
        .listActionLogs({ action, result: ActionResult.Done, subject });
}

beforeAll(async () => {
    shop = await startShop();
    owner = await makeStaff(shop.scope);
    member = await makeStaff(shop.scope, Role.Staff);
});

afterAll(() => shop.stop());

beforeEach(async () => {
    number += 1;
    email = `opdracht-${number}@example.test`;
    customerId = await makeCustomer(shop.scope, {
        email,
        first_name: 'Noor',
        last_name: 'Verzonnen',
    });
});

describe('commands with a person in them', () => {
    it.each([
        [['customers', 'Noor']],
        [['customers', '--id', 'cus_invented']],
        [['points', 'figures']],
    ])('%j refuses without --person', async (words) => {
        await expect(run(...words)).rejects.toThrow('--person');
    });

    it('finds and shows a customer, and writes that down', async () => {
        await makeOrder(shop.scope, { customerId });
        const found = await run('customers', email, ...by(member));
        expect(found).toContain(NAME);
        expect(found).toContain(customerId);
        const shown = await run(
            'customers',
            '--id',
            customerId,
            ...by(member),
        );
        expect(shown).toContain(`Naam: ${NAME}`);
        expect(shown).toContain('Bestellingen: 1');
        expect(await logs(StaffAction.PersonView, customerId)).toHaveLength(1);
    });

    it('asks for words or a number, not both and not neither', async () => {
        for (const words of [[], ['Noor', '--id', customerId]]) {
            await expect(
                run('customers', ...words, ...by(owner)),
            ).rejects.toThrow('--id');
        }
    });
});

describe('points correct', () => {
    function correct(points: string, ...more: string[]): Promise<string> {
        return run(
            'points',
            'correct',
            '--customer',
            email,
            `--points=${points}`,
            '--reason',
            'Verzonnen',
            ...by(owner),
            ...more,
        );
    }

    it('only shows the effect with --dry-run and without --confirm', async () => {
        expect(await correct('50', '--dry-run')).toContain(
            'Nieuw saldo: 50 punten.',
        );
        await expect(correct('50')).rejects.toThrow('--confirm');
        expect(await entries()).toEqual([]);
    });

    it('books the same reference once, for every customer', async () => {
        const reference = `--reference=brief-${number}`;
        expect(await correct('+50', reference, '--confirm')).toContain(
            'Het nieuwe saldo is 50 punten.',
        );
        for (const flag of ['--confirm', '--dry-run']) {
            expect(await correct('50', reference, flag)).toContain(
                'al geboekt',
            );
        }
        expect(await entries()).toMatchObject([
            { person: owner.id, points: 50, reason: 'Verzonnen' },
        ]);
        expect(await logs(StaffAction.PointsCorrect, customerId)).toHaveLength(
            1,
        );
        email = `ander-${number}@example.test`;
        await makeCustomer(shop.scope, { email });
        expect(await correct('50', reference, '--confirm')).toContain(
            'al geboekt',
        );
    });

    it('books twice without a reference, and never below zero', async () => {
        await correct('10', '--confirm');
        await correct('10', '--confirm');
        expect(await entries()).toHaveLength(2);
        await expect(correct('-21', '--confirm')).rejects.toThrow();
        expect(await entries()).toHaveLength(2);
    });

    it('is the owner’s', async () => {
        await expect(
            run(
                'points',
                'correct',
                '--customer',
                email,
                '--points',
                '5',
                '--reason',
                'Verzonnen',
                ...by(member),
                '--confirm',
            ),
        ).rejects.toThrow();
        expect(await entries()).toEqual([]);
    });
});

describe('points expire and figures', () => {
    it('says first what would happen, then does it and logs it', async () => {
        expect(await run('points', 'expire', '--dry-run')).toMatch(/vervallen/);
        expect(
            await run('points', 'expire', ...by(owner), '--confirm'),
        ).toContain('Vandaag zijn');
        expect(await logs(StaffAction.JobRun, 'expire-points')).toHaveLength(1);
    });

    it('shows the figures with names to the owner', async () => {
        await run(
            'points',
            'correct',
            '--customer',
            customerId,
            '--points',
            '99999',
            '--reason',
            'Verzonnen',
            ...by(owner),
            '--confirm',
        );
        const shown = await run(
            'points',
            'figures',
            '--days',
            '7',
            ...by(owner),
        );
        expect(shown).toContain('Mino Punten');
        expect(shown).toContain(NAME);
        await expect(run('points', 'figures', ...by(member))).rejects.toThrow();
    });
});

describe('coupons', () => {
    it('makes a code once and lists it without addresses', async () => {
        const make = [
            'coupons',
            'make',
            '--code',
            `OPDRACHT${number}`,
            '--kind',
            'percent',
            '--amount',
            '10',
            '--minimum',
            '15',
            '--limit',
            '100',
            '--until',
            'morgen',
        ];
        const looked = await run(...make, '--dry-run');
        expect(looked).toContain('Korting: 10%.');
        expect(await run('coupons', 'list')).not.toContain('OPDRACHT');
        await run(...make, ...by(owner), '--confirm');
        const listed = await run('coupons', 'list');
        expect(listed).toContain(`OPDRACHT${number}`);
        expect(listed).toContain('Keer in totaal: 100.');
        await expect(
            run(...make, ...by(owner), '--confirm'),
        ).rejects.toThrow();
    });
});

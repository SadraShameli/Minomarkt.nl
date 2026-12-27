import { randomUUID } from 'node:crypto';

import { Role } from '@minomarkt/shared/values/people';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { expect, test } from '../fixtures/shop.ts';
import {
    askQuestion,
    dashboard,
    inDatabase,
    makePerson,
    type OwnPerson,
    readLog,
    signInByCall,
} from './own-staff.ts';

const STAFF = '/admin/shop/staff';
const ACTION = 'staff.change';

const Answer = z.object({ code: z.string().optional() });

function newPerson() {
    const email = `${randomUUID()}@example.test`;
    return { email, name: 'Verzonnen Nieuweling', role: Role.Staff };
}

async function confirm(page: Page, code: string) {
    const response = await page.request.post(dashboard(STAFF), {
        data: { confirmation: code },
    });
    const { code: refusal } = Answer.parse(await response.json());
    return { code: refusal, isDone: response.ok() };
}

function countOf(email: string): Promise<number> {
    return inDatabase(async (sql) => {
        const rows = await sql<
            unknown[]
        >`select "id" from "staff_member" where "email" = ${email}`;
        return rows.length;
    });
}

test.describe('a question before an action', () => {
    let owner: OwnPerson;
    let page: Page;

    test.beforeEach(async ({ newVisitor, request }) => {
        owner = await makePerson(request, Role.Owner);
        page = await newVisitor();
        await signInByCall(page, owner);
    });

    test('does nothing until it is confirmed, and then once', async () => {
        const wanted = newPerson();
        const { code, lines } = await askQuestion(page, STAFF, wanted);
        expect(lines.join(' ')).toContain(wanted.name);
        expect(await countOf(wanted.email)).toBe(0);
        const presses = await Promise.all([
            confirm(page, code),
            confirm(page, code),
        ]);
        expect(presses.filter(({ isDone }) => isDone)).toHaveLength(1);
        expect(presses.map((press) => press.code)).toContain(
            'confirmation_used',
        );
        expect(await countOf(wanted.email)).toBe(1);
        expect(await readLog(owner)).toContainEqual({
            action: ACTION,
            result: 'done',
        });
    });

    test('works for nobody else', async ({ newVisitor, request }) => {
        const wanted = newPerson();
        const { code } = await askQuestion(page, STAFF, wanted);
        const stranger = await makePerson(request, Role.Owner);
        const other = await newVisitor();
        await signInByCall(other, stranger);
        expect(await confirm(other, code)).toMatchObject({
            code: 'not_allowed',
            isDone: false,
        });
        expect(await countOf(wanted.email)).toBe(0);
        expect(await readLog(stranger)).toEqual([
            { action: ACTION, result: 'refused' },
        ]);
    });

    test('stops after five minutes', async () => {
        const wanted = newPerson();
        const { code } = await askQuestion(page, STAFF, wanted);
        await inDatabase(
            (sql) =>
                sql`update "confirmation" set "expires_at" = now() - interval '1 second' where "person" = ${owner.id}`,
        );
        expect(await confirm(page, code)).toMatchObject({
            code: 'not_possible_now',
            isDone: false,
        });
        expect(await countOf(wanted.email)).toBe(0);
        expect(await readLog(owner)).toEqual([
            { action: ACTION, result: 'expired' },
        ]);
    });

    test('stops when it is cancelled', async () => {
        const wanted = newPerson();
        const { code } = await askQuestion(page, STAFF, wanted);
        const cancelled = await page.request.post(
            dashboard('/admin/shop/confirmations/cancel'),
            { data: { code } },
        );
        expect(cancelled.ok()).toBe(true);
        expect((await confirm(page, code)).isDone).toBe(false);
        expect(await countOf(wanted.email)).toBe(0);
        expect(await readLog(owner)).toContainEqual({
            action: ACTION,
            result: 'cancelled',
        });
    });

    test('ends the older question about the same thing', async () => {
        const older = await askQuestion(page, STAFF, newPerson());
        const newer = await askQuestion(page, STAFF, newPerson());
        expect((await confirm(page, older.code)).isDone).toBe(false);
        expect((await confirm(page, newer.code)).isDone).toBe(true);
    });
});

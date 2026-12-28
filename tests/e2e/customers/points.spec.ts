import { ProblemCode } from '@minomarkt/shared/problems';
import { PointsKind } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { dashboard, inDatabase, readLog } from '../access/own-staff.ts';
import { expect, test } from '../fixtures/shop.ts';
import { signInAs } from '../settings/settings-page.ts';
import { block, makeAccount, question } from './invented.ts';

function countEntries(customerId: string): Promise<number> {
    return inDatabase(async (sql) => {
        const rows = await sql<
            unknown[]
        >`select 1 from "points_entry" where "customer_id" = ${customerId} and "kind" = ${PointsKind.Manual}`;
        return rows.length;
    });
}

test('scenario 2: a negative balance explains itself', async ({
    newVisitor,
    request,
}) => {
    const account = await makeAccount(-20);
    const { page } = await signInAs(Role.Staff, { newVisitor, request });
    await page.goto(dashboard(`/app/customers/${account.id}`));
    await expect(block(page, 'Punten')).toContainText(
        '-20 punten (wordt verrekend met nieuwe punten)',
    );
});

test('scenario 4: the owner corrects points, and they count once', async ({
    newVisitor,
    request,
}) => {
    const account = await makeAccount(10);
    const { page } = await signInAs(Role.Owner, { newVisitor, request });
    await page.goto(dashboard(`/app/customers/${account.id}`));
    await page.getByRole('button', { name: 'Punten corrigeren…' }).click();
    const form = page.getByRole('dialog');
    await form.getByLabel('Hoeveel punten?').fill('0');
    await form.getByLabel('Waarvoor?').fill('Verzonnen reden');
    await form.getByRole('button', { name: 'Verder' }).click();
    await expect(form.getByRole('alert')).toContainText('niet 0');

    await form.getByLabel('Hoeveel punten?').fill('50');
    await form.getByRole('button', { name: 'Verder' }).click();
    await expect(question(page)).toContainText('Saldo nu: 10 punten.');
    await expect(question(page)).toContainText('Nieuw saldo: 60 punten.');
    expect(await countEntries(account.id)).toBe(0);
    await question(page)
        .getByRole('button', { name: 'Ja, boek 50 punten' })
        .dblclick();
    await expect(
        page.getByText('Geboekt. Het saldo is nu 60 punten.'),
    ).toBeVisible();
    await expect(block(page, 'Punten')).toContainText('Verzonnen reden');
    expect(await countEntries(account.id)).toBe(1);
});

test('staff read the list of points but correct nothing', async ({
    newVisitor,
    request,
}) => {
    const account = await makeAccount(-31);
    const { page, person } = await signInAs(Role.Staff, {
        newVisitor,
        request,
    });
    await page.goto(dashboard('/app/punten?filter=negative'));
    await expect(page.getByRole('link', { name: account.name })).toBeVisible();
    await expect(
        page.getByRole('button', { name: 'Punten corrigeren…' }),
    ).toHaveCount(0);
    const answer = await page.request.post(
        dashboard(`/admin/shop/customers/${account.id}/points`),
        { data: { points: 50, reason: 'Verzonnen' } },
    );
    expect(await answer.json()).toMatchObject({
        code: ProblemCode.NotAllowed,
    });
    expect(await countEntries(account.id)).toBe(0);
    expect(await readLog(person)).toContainEqual({
        action: StaffAction.PointsCorrect,
        result: ActionResult.Refused,
    });
});

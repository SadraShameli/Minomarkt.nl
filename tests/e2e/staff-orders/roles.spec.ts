import { staffOrders } from '@minomarkt/medusa/src/api/rules/staff-orders';
import { Access } from '@minomarkt/medusa/src/api/rules/types';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderState } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { dashboard, readLog } from '../access/own-staff.ts';
import { forgetSharedLimits } from '../requests/requests.ts';
import { signInAs } from '../settings/settings-page.ts';
import { expect, openOrder, test } from './desk.ts';

const OWNER_RULES = staffOrders.rules.filter(
    ({ role }) => role === Access.Owner,
);

const NOT_FOR_STAFF = [
    'Afhaaltijd verzetten…',
    'Bestelling wijzigen…',
    'Contactgegevens wijzigen…',
    'Terugbetalen…',
    'Stap terugzetten…',
];

test('scenario 26: every action of the owner is refused for staff, and logged', async ({
    desk,
    newVisitor,
    request,
}) => {
    const order = await desk.order();
    const { page, person } = await signInAs(Role.Staff, {
        newVisitor,
        request,
    });
    const before = await desk.read(order);
    expect(OWNER_RULES.length).toBeGreaterThanOrEqual(10);
    const day = addDays(dayOf(new Date()), 50);
    for (const { address, method } of OWNER_RULES) {
        await forgetSharedLimits();
        const path = address
            .replace(':day', () => day)
            .replaceAll(':id', () => order.orderId);
        const answer = await page.request.fetch(dashboard(path), {
            data:
                method === 'GET'
                    ? undefined
                    : {
                          key: crypto.randomUUID(),
                          seenState: OrderState.Received,
                      },
            method,
        });
        expect(answer.status(), `${method} ${path}`).toBe(403);
        expect(await answer.json(), path).toMatchObject({
            code: ProblemCode.NotAllowed,
        });
    }
    const refused = (await readLog(person))
        .filter(({ result }) => result === ActionResult.Refused)
        .map(({ action }) => action);
    for (const action of [
        StaffAction.OrderChange,
        StaffAction.OrderCorrectStep,
        StaffAction.OrderEnter,
        StaffAction.OrderMove,
        StaffAction.OrderRefund,
        StaffAction.PickupClose,
        StaffAction.PickupReopen,
    ]) {
        expect(refused, action).toContain(action);
    }
    expect(await desk.read(order)).toMatchObject({
        amounts: before.amounts,
        contact: before.contact,
        pickup: before.pickup,
        refunds: [],
        state: before.state,
    });
});

test('scenario 26, on the screen: staff see no button of the owner', async ({
    desk,
    ownerPage,
    staffPage,
}) => {
    const order = await desk.order();
    await desk.step(order, OrderState.Preparing);
    const menuOf = async (page: typeof staffPage) => {
        await openOrder(page, order);
        await page
            .getByRole('button', {
                name: `Meer acties voor bestelling #${order.number}`,
            })
            .click();
        return page.getByRole('menuitem').allInnerTexts();
    };
    const [ofOwner, ofStaff] = [
        await menuOf(ownerPage),
        await menuOf(staffPage),
    ];
    for (const name of NOT_FOR_STAFF) {
        expect(ofOwner.join('\n')).toContain(name);
        expect(ofStaff.join('\n')).not.toContain(name);
    }
    await staffPage.goto(dashboard('/app/bestelling-invoeren'));
    await expect(
        staffPage.getByText(
            'Alleen de eigenaar kan een bestelling invoeren of wijzigen.',
        ),
    ).toBeVisible();
});

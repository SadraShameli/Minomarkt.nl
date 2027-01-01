import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';

import { dashboard } from '../access/own-staff.ts';
import type { KeptMessage } from '../fixtures/messages.ts';
import { expect, test } from '../fixtures/shop.ts';
import { ON_SITE_WITHIN_MS, signInAs } from '../settings/settings-page.ts';
import { switchSmsOff, switchSmsOn } from '../settings/sms-switch.ts';
import { Inbox, inventCustomer, orderInCash, StaffOrder } from './ordering.ts';

const PRIVATE_PAGE = /\/afrekenen\/bestelling-ontvangen\/\d+\/\?code=/;

function textOf({ text }: KeptMessage): string {
    return text.replaceAll(/\s+/g, ' ');
}

test.afterEach(async () => {
    await switchSmsOff();
});

test('with a key of Bird a customer without an address gets everything by SMS', async ({
    menu,
    messages,
    newVisitor,
    page,
    request,
}) => {
    test.setTimeout(420_000);
    const owner = await signInAs(Role.Owner, { newVisitor, request });
    await switchSmsOn(owner.page);

    const customer = inventCustomer(false);
    const inbox = new Inbox(messages, customer);
    const number = await orderInCash(page, customer, await menu.dish());
    const confirmed = await inbox.oneSms(MessageKind.OrderConfirmedSms);
    expect(textOf(confirmed)).toContain(`Bestelling ${number}`);
    expect(confirmed.text).toMatch(PRIVATE_PAGE);
    await expect(async () => {
        await page.reload();
        await expect(page.getByRole('main')).toContainText(
            'Je ontvangt een sms met een link naar deze pagina.',
            { timeout: 2000 },
        );
    }).toPass({ timeout: ON_SITE_WITHIN_MS });
    await expect(
        page.getByRole('heading', { name: 'Bewaar je link' }),
    ).toHaveCount(0);

    const order = new StaffOrder(owner.page, number);
    const tells = (time: string) =>
        expect
            .poll(
                async () =>
                    (await inbox.sms(MessageKind.OrderDelayedSms)).flatMap(
                        ({ text }) =>
                            /afhaaltijd: (\d\d:\d\d)/.exec(text)?.[1] ?? [],
                    ),
                { timeout: 90_000 },
            )
            .toContain(time);
    const first = await order.delay();
    await tells(first);
    const second = await order.delay();
    expect(second).not.toBe(first);
    await tells(second);

    const { id } = await order.read();
    const note = `Je kunt ook achterom, nummer ${Date.now()}.`;
    await owner.page.goto(dashboard(`/app/orders/${id}`));
    await owner.page.getByRole('button', { name: 'Notitie sturen' }).click();
    const panel = owner.page.getByRole('dialog');
    const field = panel.getByLabel('Notitie voor de klant');
    await field.fill('Een lange tekst. '.repeat(40));
    await expect(panel.getByText(/te lang voor een sms/)).toBeVisible();
    await field.fill(note);
    await expect(panel.getByText(/te lang voor een sms/)).toBeHidden();
    await panel.getByRole('button', { name: 'Versturen' }).click();
    await expect(panel).toBeHidden();
    const sent = await messages.waitFor({
        channel: MessageChannel.Sms,
        kind: MessageKind.OrderNoteSms,
        receiver: customer.phone,
    });
    expect(textOf(sent)).toContain(note);

    await order.cancel();
    expect(textOf(await inbox.oneSms(MessageKind.OrderCancelledSms))).toContain(
        `Bestelling ${number}`,
    );
});

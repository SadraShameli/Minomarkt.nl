import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';
import {
    type APIResponse,
    type Browser,
    type Page,
    request,
} from '@playwright/test';
import { z } from 'zod';

import { savedStateAt } from '../access/own-staff.ts';
import { forgetSharedLimits } from '../fixtures/limits.ts';
import { KeptMessages } from '../fixtures/messages.ts';
import { readSetting } from '../fixtures/settings.ts';
import { expect } from '../fixtures/shop.ts';
import {
    forgetSecondStep,
    signInAs,
    type StaffAccount,
} from '../fixtures/staff.ts';

const STAFF = '/admin/shop/staff';
const INVITE_TOKEN = /[?&]token=([\w.-]+)/;

const Asked = z.object({ values: z.object({ code: z.string() }) });
const Token = z.object({ token: z.string() });
const People = z.object({
    staff: z.array(z.object({ email: z.string(), id: z.string() })),
});

async function confirmed(
    page: Page,
    path: string,
    data: object,
): Promise<APIResponse> {
    await forgetSharedLimits();
    const first = await page.request.post(path, { data });
    if (first.ok()) {
        return first;
    }
    const { values } = Asked.parse(await first.json());
    const second = await page.request.post(path, {
        data: { confirmation: values.code },
    });
    expect(second.ok(), await second.text()).toBe(true);
    return second;
}

export class ExtraOwner {
    private constructor(
        private readonly owner: Page,
        private readonly id: string,
        private readonly account: StaffAccount,
    ) {}

    public static async invite(owner: Page): Promise<ExtraOwner> {
        const name = `eigenaar-${crypto.randomUUID().slice(0, 8)}`;
        const account = {
            email: `${name}@example.test`,
            name,
            password: `proef-${crypto.randomUUID()}`,
        };
        const { email, password } = account;
        await confirmed(owner, STAFF, {
            email,
            name,
            role: Role.Owner,
        });
        const mail = await new KeptMessages().waitFor({
            channel: MessageChannel.Email,
            kind: MessageKind.StaffInvite,
            receiver: email,
        });
        const [, invitation = ''] = INVITE_TOKEN.exec(mail.text) ?? [];
        const stranger = await request.newContext({
            baseURL: readSetting('DASHBOARD_ADDRESS'),
        });
        const registered = await stranger.post(
            '/auth/user/emailpass/register',
            { data: { email, password } },
        );
        const { token } = Token.parse(await registered.json());
        const accepted = await stranger.post(
            `/admin/invites/accept?token=${invitation}`,
            {
                data: { email, first_name: name, last_name: 'Proef' },
                headers: { authorization: `Bearer ${token}` },
            },
        );
        expect(accepted.ok(), await accepted.text()).toBe(true);
        await stranger.dispose();
        const list = await owner.request.get(STAFF);
        const person = People.parse(await list.json()).staff.find(
            (one) => one.email === email,
        );
        if (person === undefined) {
            throw new Error(`${email} is not in the list of staff.`);
        }
        return new ExtraOwner(owner, person.id, account);
    }

    public get name(): string {
        return this.account.name;
    }

    public async openDashboard(browser: Browser): Promise<Page> {
        const context = await browser.newContext({
            baseURL: readSetting('DASHBOARD_ADDRESS'),
        });
        const page = await context.newPage();
        await this.signInOn(page);
        return page;
    }

    public async signInOn(page: Page): Promise<void> {
        await expect(async () => {
            await signInAs(page.request, this.account);
        }).toPass({ timeout: 120_000 });
    }

    public async becomeStaff(): Promise<void> {
        const address = `${STAFF}/${this.id}`;
        await confirmed(this.owner, address, {
            role: Role.Staff,
            seen: await savedStateAt(this.owner, address),
            work: 'save',
        });
    }

    public async remove(): Promise<void> {
        await confirmed(this.owner, `${STAFF}/${this.id}`, { work: 'remove' });
        await forgetSecondStep(this.account);
    }
}

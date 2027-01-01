import type { OpenHours } from '@minomarkt/shared/pickup-steps';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Day } from '@minomarkt/shared/shapes/basics';
import type { Role } from '@minomarkt/shared/values/people';
import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import type { APIRequestContext, Page } from '@playwright/test';
import { z } from 'zod';

import {
    dashboard,
    makePerson,
    type OwnPerson,
    signInByCall,
} from '../access/own-staff.ts';
import { expect } from '../fixtures/shop.ts';

type Asker = Pick<Page, 'request'>;

const DAYS = '/admin/shop/pickup/days';

export const ON_SITE_WITHIN_MS = 75_000;

const Stored = z.object({
    content: z.record(z.string(), z.unknown()),
    version: z.string().nullable(),
});

const Question = z.object({
    code: z.literal('needs_confirmation'),
    values: z.object({ code: z.string() }),
});

export interface SignedIn {
    readonly page: Page;
    readonly person: OwnPerson;
}

export async function signInAs(
    role: Role,
    {
        newVisitor,
        request,
    }: {
        readonly newVisitor: () => Promise<Page>;
        readonly request: APIRequestContext;
    },
): Promise<SignedIn> {
    const person = await makePerson(request, role);
    const page = await newVisitor();
    await signInByCall(page, person);
    return { page, person };
}

function addressOf(group: SettingGroup): string {
    return dashboard(`/admin/shop/settings/${group}`);
}

export async function readGroup(
    page: Asker,
    group: SettingGroup,
): Promise<z.infer<typeof Stored>> {
    const answer = await page.request.get(addressOf(group));
    return Stored.parse(await answer.json());
}

const Overtaken = z.object({
    code: z.literal(ProblemCode.ConfirmationExpired),
});

export async function sendConfirmed(
    page: Asker,
    path: string,
    data: object,
): Promise<void> {
    const address = dashboard(path);
    const askAndConfirm = async () => {
        const answer = await page.request.post(address, { data });
        const question = Question.safeParse(await answer.json());
        return question.success
            ? page.request.post(address, {
                  data: { confirmation: question.data.values.code },
              })
            : answer;
    };
    let answer = await askAndConfirm();
    while (Overtaken.safeParse(await answer.json()).success) {
        answer = await askAndConfirm();
    }
    expect(
        answer.ok(),
        `${path}: ${answer.status()} ${await answer.text()}`,
    ).toBe(true);
}

export async function saveGroup(
    page: Asker,
    group: SettingGroup,
    content: object,
    keys: Readonly<Record<string, string>> = {},
): Promise<void> {
    const { version } = await readGroup(page, group);
    await sendConfirmed(page, `/admin/shop/settings/${group}`, {
        content,
        keys,
        version,
    });
}

export async function closeDay(
    page: Asker,
    day: Day,
    reason: string,
): Promise<void> {
    await sendConfirmed(page, `${DAYS}/${day}/close`, { reason });
}

export async function reopenDay(page: Page, day: Day): Promise<void> {
    await sendConfirmed(page, `${DAYS}/${day}/reopen`, {});
}

export async function changeHours(
    page: Page,
    day: Day,
    { hours, seen }: Readonly<Record<'hours' | 'seen', OpenHours | null>>,
): Promise<void> {
    await sendConfirmed(page, `${DAYS}/${day}/hours`, { hours, seen });
}

export async function openGroup(
    page: Page,
    group: SettingGroup,
): Promise<void> {
    await page.goto(dashboard(`/app/settings/winkel/${group}`));
}

export async function save(page: Page): Promise<void> {
    await page.getByRole('button', { exact: true, name: 'Opslaan' }).click();
}

export async function expectSaved(page: Page): Promise<void> {
    await expect(page.getByText('Opgeslagen.').first()).toBeVisible();
}

export async function confirmIn(
    page: Page,
    button = 'Bevestigen',
): Promise<void> {
    const question = page.getByRole('alertdialog');
    await question.getByRole('button', { exact: true, name: button }).click();
    await expect(question).toBeHidden();
}

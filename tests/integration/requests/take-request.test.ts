import { withRedis } from '@minomarkt/medusa/src/lib/redis';
import { REQUESTS_MODULE } from '@minomarkt/medusa/src/modules/requests/index';
import type { RequestsService } from '@minomarkt/medusa/src/modules/requests/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { forgetSettings } from '@minomarkt/medusa/src/modules/system/settings/read';
import { noteStart } from '@minomarkt/medusa/src/workflows/requests/judge';
import { readRequest } from '@minomarkt/medusa/src/workflows/requests/read-requests';
import { takeRequest } from '@minomarkt/medusa/src/workflows/requests/take-request';
import { LimitName } from '@minomarkt/shared/limits';
import {
    MAIL_MONTHS,
    MailMonth,
    PART_OF_MAIL,
} from '@minomarkt/shared/mail-month';
import type { RequestInput } from '@minomarkt/shared/shapes/requests';
import { Locale } from '@minomarkt/shared/values/locale';
import {
    MessageChannel,
    MessageKind,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { FormKind, RequestBox } from '@minomarkt/shared/values/requests';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    onTestFinished,
} from 'vitest';

import { type StartedShop, startShop } from '../start.ts';

const REAL_VISITOR = '192.0.2.1';
const NEW_VISITOR = '192.0.2.2';

let shop: StartedShop;
let requests: RequestsService;
let number = 0;

function contact(changes: Partial<RequestInput> = {}): RequestInput {
    number += 1;
    return {
        answers: {
            email: `Gast-${number}@example.test`,
            message: 'Zijn jullie maandag open?',
            name: 'Verzonnen Gast',
        },
        form: FormKind.Contact,
        page: '/contact/?bron=mail#formulier',
        proof: null,
        trap: '',
        ...changes,
    } as RequestInput;
}

async function take(
    input: RequestInput,
    visitor = REAL_VISITOR,
    language: Locale = Locale.Dutch,
) {
    const { result } = await takeRequest(shop.scope).run({
        input: { input, language, visitor },
    });
    return result;
}

async function rowsOf(input: RequestInput) {
    const email = 'email' in input.answers ? input.answers.email : '';
    return requests.listFormRequests(
        { email: email.toLowerCase() },
        { relations: ['events'] },
    );
}

async function messagesAbout(id: string | undefined): Promise<string[]> {
    const messages = await shop.scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages({ subject: `request:${id}` });
    return messages.map(({ key }) => key).toSorted();
}

async function historyOf(id = ''): Promise<string[]> {
    const { history } = await readRequest(shop.scope, id);
    return history.map(({ text }) => text);
}

beforeAll(async () => {
    shop = await startShop();
    requests = shop.scope.resolve(REQUESTS_MODULE);
    await shop.scope.resolve<SystemService>(SYSTEM_MODULE).changeSetting({
        change: (stored) => ({ ...stored, shopMailbox: 'shop@example.test' }),
        group: SettingGroup.Messages,
        person: null,
    });
    forgetSettings(SettingGroup.Messages);
    await noteStart(REAL_VISITOR);
    await withRedis(async (redis) => {
        const [key = ''] = await redis.keys('request-start:*');
        await redis.set(key, String(Date.now() - 60_000));
    });
});

afterAll(async () => {
    await shop.stop();
});

describe('taking a request', () => {
    it('keeps a real one, with one mail to the shop and one receipt', async () => {
        const input = contact();
        const { isJudgedReal, requestId } = await take(input);
        const rows = await rowsOf(input);
        expect(isJudgedReal).toBe(true);
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({
            box: RequestBox.Active,
            id: requestId,
            page: '/contact/',
            read: false,
        });
        expect(rows[0]?.events.map(({ action }) => action)).toEqual([
            'received',
        ]);
        expect(await messagesAbout(rows[0]?.id)).toEqual([
            `alert:request_new:${requestId}:dashboard`,
            `request:${requestId}:form_receipt`,
            `request:${requestId}:shop_form_new`,
        ]);
    });

    it('takes the language of the page it was sent from last', async () => {
        const input = contact();
        await take(input);
        expect(await rowsOf(input)).toMatchObject([{ language: 'nl' }]);
        await take(input, REAL_VISITOR, Locale.Turkish);
        expect(await rowsOf(input)).toMatchObject([{ language: 'tr' }]);
    });

    it('keeps spam and tells nobody', async () => {
        const input = contact({ trap: 'filled' });
        await take(input);
        const [row] = await rowsOf(input);
        expect(row?.box).toBe(RequestBox.Spam);
        expect(await messagesAbout(row?.id)).toEqual([]);
    });

    it('keeps a doubtful one without a receipt', async () => {
        const input = contact();
        await take(input, NEW_VISITOR);
        const [row] = await rowsOf(input);
        expect(row?.box).toBe(RequestBox.Doubtful);
        expect(await historyOf(row?.id)).toContain(
            'De afzender kreeg geen bevestiging per e-mail',
        );
        expect(await messagesAbout(row?.id)).toEqual([
            `alert:request_new:${row?.id}:dashboard`,
            `request:${row?.id}:shop_form_doubtful`,
        ]);
    });

    it('moves a doubtful one to the inbox without a second mail', async () => {
        const input = contact();
        await take(input, NEW_VISITOR);
        const [first] = await rowsOf(input);
        const before = await messagesAbout(first?.id);
        await take(input);
        const rows = await rowsOf(input);
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({ box: RequestBox.Active, revision: 2 });
        expect(await messagesAbout(first?.id)).toEqual(before);
    });

    it('keeps one row of ten equal ones at once', async () => {
        const input = contact();
        const taken = await Promise.all(
            Array.from({ length: 10 }, () => take(input)),
        );
        const rows = await rowsOf(input);
        expect(rows).toHaveLength(1);
        expect(new Set(taken.map(({ requestId }) => requestId)).size).toBe(1);
        expect(await messagesAbout(rows[0]?.id)).toHaveLength(3);
    });
});

describe('a sender who got no mail', () => {
    beforeEach(() =>
        withRedis(async (redis) => {
            const keys = await redis.keys(`limit:${LimitName.FormMailTotal}:*`);
            await Promise.all(keys.map((key) => redis.del(key)));
        }),
    );

    it('is told on the request when one place was left in the month', async () => {
        const system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
        const kinds = Object.entries(PART_OF_MAIL)
            .filter(([, part]) => part === MailMonth.Strangers)
            .map(([kind]) => kind);
        const strangers = (
            await system.listMessages(
                { channel: MessageChannel.Email, kind: kinds },
                { take: null },
            )
        ).filter(
            ({ service_number: number, state }) =>
                number !== null ||
                state === MessageState.Open ||
                state === MessageState.Sending,
        );
        const used = await system.createMessages(
            Array.from(
                {
                    length:
                        MAIL_MONTHS[MailMonth.Strangers] - strangers.length - 1,
                },
                () => ({
                    channel: MessageChannel.Email,
                    due_at: new Date(),
                    key: crypto.randomUUID(),
                    kind: MessageKind.SignInLinkNew,
                    service_number: 'invented',
                    state: MessageState.Sent,
                    subject: 'link:invented',
                }),
            ),
        );
        onTestFinished(() => system.deleteMessages(used.map(({ id }) => id)));
        const { requestId } = await take(contact());
        expect(await messagesAbout(requestId ?? '')).toEqual([
            `alert:request_new:${requestId}:dashboard`,
            `request:${requestId}:shop_form_new`,
        ]);
        expect(await historyOf(requestId ?? '')).toContain(
            'De afzender kreeg geen bevestiging per e-mail: de limiet is bereikt',
        );
    });

    it('is told on the request when the mail did not arrive', async () => {
        const { requestId } = await take(contact());
        const failed =
            'De bevestiging per e-mail aan de afzender is niet aangekomen';
        expect(await historyOf(requestId ?? '')).not.toContain(failed);
        const system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
        const [receipt] = await system.listMessages({
            key: `request:${requestId}:form_receipt`,
        });
        await system.updateMessages({
            id: receipt?.id ?? '',
            state: MessageState.Failed,
        });
        expect(await historyOf(requestId ?? '')).toContain(failed);
    });
});

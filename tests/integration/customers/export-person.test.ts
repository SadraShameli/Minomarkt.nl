import { PEOPLE_MODULE } from '@minomarkt/medusa/src/modules/people/index';
import type { PeopleService } from '@minomarkt/medusa/src/modules/people/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { DataFileType } from '@minomarkt/medusa/src/workflows/customers/data-file';
import {
    exportForStaff,
    exportPerson,
    ExportPersonInput,
    readCopyByLink,
} from '@minomarkt/medusa/src/workflows/customers/export-person';
import { openContent } from '@minomarkt/medusa/src/workflows/messages/saved-content';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Locale } from '@minomarkt/shared/values/locale';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    Channel,
    PrivacyKind,
    PrivacyState,
} from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import { makeStaff, problemOf } from './invented-owner.ts';
import { makeCustomer, makeOrder } from './invented-people.ts';

const EMAIL = 'noor.kopie@example.test';

let shop: StartedShop;
let people: PeopleService;

async function askCopy(): Promise<string> {
    const { id } = await people.createPrivacyRequests({
        contact: EMAIL,
        kind: PrivacyKind.Copy,
        state: PrivacyState.Confirmed,
    });
    return id;
}

async function codeOf(requestId: string): Promise<string> {
    const [message] = await shop.scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages({
            key: `account:${MessageKind.PrivacyCopyReady}:${requestId}`,
        });
    const text = JSON.stringify(openContent(message?.values ?? ''));
    return /code=([\da-f]+)/.exec(text)?.[1] ?? '';
}

beforeAll(async () => {
    shop = await startShop();
    people = shop.scope.resolve<PeopleService>(PEOPLE_MODULE);
    const customerId = await makeCustomer(shop.scope, {
        email: EMAIL,
        first_name: 'Noorelia',
    });
    await makeOrder(shop.scope, {
        customerId,
        email: EMAIL,
        firstName: 'Noorelia',
    });
    await makeOrder(shop.scope, {
        email: 'ander@example.test',
        firstName: 'Anderlief',
    });
});

afterAll(() => shop.stop());

describe('a copy for a customer', () => {
    it('scenario 15: is made once, and can be opened again and again', async () => {
        const requestId = await askCopy();
        await Promise.all([
            exportPerson(shop.scope).run({ input: { requestId } }),
            exportPerson(shop.scope).run({ input: { requestId } }),
        ]);
        const [request] = await people.listPrivacyRequests({ id: requestId });
        expect(request?.state).toBe(PrivacyState.Done);
        expect(request?.file).not.toContain('Noorelia');
        const code = await codeOf(requestId);
        for (const type of Object.values(DataFileType)) {
            const { content } = await readCopyByLink(
                shop.scope,
                code,
                type,
                Locale.Dutch,
            );
            expect(content).toContain('Noorelia');
            expect(content).not.toContain('Anderlief');
        }
    });

    it('is in the language of the page where it is opened', async () => {
        const requestId = await askCopy();
        await exportPerson(shop.scope).run({ input: { requestId } });
        const { content } = await readCopyByLink(
            shop.scope,
            await codeOf(requestId),
            DataFileType.Html,
            Locale.Polish,
        );
        expect(content).toContain('Noorelia');
        expect(content).toContain('lang="pl"');
        expect(content).toContain('Moje dane');
        expect(content).not.toContain('Voornaam');
    });

    it('is gone after 7 days', async () => {
        const requestId = await askCopy();
        await exportPerson(shop.scope).run({ input: { requestId } });
        const code = await codeOf(requestId);
        await people.updatePrivacyRequests({
            file_ends_at: new Date(Date.now() - 1000),
            id: requestId,
        });
        const problem = await problemOf(
            readCopyByLink(shop.scope, code, DataFileType.Html, Locale.Dutch),
        );
        expect(problem?.code).toBe(ProblemCode.LinkExpired);
    });

    it('comes through the address of the site', async () => {
        const requestId = await askCopy();
        await exportPerson(shop.scope).run({ input: { requestId } });
        const response = await shop.ask('/store/shop/privacy/file', {
            body: JSON.stringify({ code: await codeOf(requestId) }),
            headers: {
                'content-type': 'application/json',
                'x-visitor-ip': '192.0.2.44',
            },
            method: 'POST',
        });
        expect(response.headers.get('content-type')).toContain('text/html');
        expect(await response.text()).toContain('Noorelia');
    });
});

describe('a copy for staff', () => {
    it('needs the tick for a person without an account', async () => {
        const act = {
            channel: Channel.Dashboard,
            person: await makeStaff(shop.scope),
        };
        const ask = (input: object) =>
            exportForStaff(shop.scope, act, ExportPersonInput.parse(input));
        const guest = { contact: 'ander@example.test' };
        expect(await problemOf(ask(guest))).toMatchObject({
            values: { fields: [{ field: 'isChecked' }] },
        });
        const { content } = await ask({ ...guest, isChecked: true });
        expect(content).toContain('Anderlief');
        expect((await ask({ contact: EMAIL })).content).toContain('Noorelia');
    });
});

import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer, Modules } from '@medusajs/framework/utils';
import type { MessageChoices } from '@minomarkt/shared/shapes/account';
import { ActorKind, RefusalKind } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { personKeys } from '~/lib/person-key';
import { PEOPLE_MODULE } from '~/modules/people/index';
import { readMessages, saveMessages } from '~/workflows/account/save-messages';

const { setNewsletter } = vi.hoisted(() => ({ setNewsletter: vi.fn() }));

vi.mock('~/environment', () => ({
    readEnvironment: () => ({
        PERSON_KEY: 'invented-key-with-enough-characters',
    }),
}));
vi.mock('~/workflows/newsletter/set-newsletter', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    const step = sdk.createStep(
        'set-newsletter-step',
        async (input: Record<string, unknown>) =>
            new sdk.StepResponse(await setNewsletter(input)),
    );
    return {
        setNewsletter: sdk.createWorkflow(
            'set-newsletter',
            (input: Record<string, unknown>) =>
                new sdk.WorkflowResponse(step(input)),
        ),
    };
});

interface Row {
    email_key: string | null;
    id: string;
    kind: RefusalKind;
    phone_key: string | null;
}

const CONTACT = { email: 'noor@example.test', phone: '0612345678' };
const { emailKey = '', phoneKey = '' } = personKeys(CONTACT);

let rows: Row[];
let removed: Row[];
let hasNewsletter: boolean;
let scope: MedusaContainer;

const people = {
    createMessageRefusals: async (added: Omit<Row, 'id'>[]) => {
        const made = added.map((row, index) => ({
            ...row,
            id: `refusal_new_${index}`,
        }));
        rows.push(...made);
        return made;
    },
    deleteMessageRefusals: async (ids: string[]) => {
        rows = rows.filter(({ id }) => !ids.includes(id));
    },
    listCustomerProfiles: async () => [{ newsletter_consent: hasNewsletter }],
    listMessageRefusals: async (filter: Partial<Record<keyof Row, unknown>>) =>
        rows.filter(
            ({ email_key, kind, phone_key }) =>
                (filter.email_key === undefined ||
                    filter.email_key === email_key) &&
                (filter.phone_key === undefined ||
                    filter.phone_key === phone_key) &&
                Array.isArray(filter.kind) &&
                filter.kind.includes(kind),
        ),
    restoreMessageRefusals: async (ids: string[]) => {
        rows.push(...removed.filter(({ id }) => ids.includes(id)));
    },
    softDeleteMessageRefusals: async (ids: string[]) => {
        removed = rows.filter(({ id }) => ids.includes(id));
        rows = rows.filter(({ id }) => !ids.includes(id));
    },
};

function save(changes: Partial<MessageChoices>) {
    return saveMessages(scope).run({
        input: {
            actor: { customerId: 'cus_1', kind: ActorKind.Customer },
            language: 'fa',
            choices: {
                newsletter: hasNewsletter,
                reminder: true,
                reviewRequest: true,
                ...changes,
            },
        },
    });
}

beforeEach(() => {
    setNewsletter.mockReset().mockResolvedValue('on');
    rows = [];
    removed = [];
    hasNewsletter = false;
    scope = createMedusaContainer();
    scope.register(PEOPLE_MODULE, asValue(people));
    scope.register(
        Modules.CUSTOMER,
        asValue({ retrieveCustomer: async () => CONTACT }),
    );
});

describe('the choice of messages', () => {
    it('shows a stop link in a mail as off', async () => {
        rows = [
            {
                email_key: emailKey,
                id: 'refusal_1',
                kind: RefusalKind.Review,
                phone_key: null,
            },
        ];
        expect(await readMessages(scope, 'cus_1')).toEqual({
            newsletter: false,
            reminder: true,
            reviewRequest: false,
        });
    });

    it('leaves what belongs only to the phone number alone', async () => {
        const ofSomebodyElse = {
            email_key: 'key-of-somebody-else',
            id: 'refusal_1',
            kind: RefusalKind.Review,
            phone_key: phoneKey,
        };
        rows = [ofSomebodyElse];
        expect(await readMessages(scope, 'cus_1')).toMatchObject({
            reviewRequest: true,
        });
        await save({});
        expect(rows).toEqual([ofSomebodyElse]);
    });

    it('switches off for the address, once', async () => {
        await save({ reminder: false });
        await save({ reminder: false });
        expect(rows).toEqual([
            expect.objectContaining({
                email_key: emailKey,
                kind: RefusalKind.Reminder,
            }),
        ]);
        expect(rows[0]?.phone_key ?? null).toBeNull();
    });

    it('switches on again after a stop link', async () => {
        rows = [
            {
                email_key: emailKey,
                id: 'refusal_1',
                kind: RefusalKind.Review,
                phone_key: phoneKey,
            },
        ];
        await save({});
        expect(rows).toEqual([]);
    });

    it.each(['on', 'invited', 'busy', 'failed'])(
        'passes on that the newsletter is "%s"',
        async (change) => {
            setNewsletter.mockResolvedValue(change);
            const { result } = await save({ newsletter: true });
            expect(result.newsletterChange).toBe(change);
            expect(setNewsletter).toHaveBeenCalledExactlyOnceWith({
                customerId: 'cus_1',
                language: 'fa',
                on: true,
            });
        },
    );

    it('leaves the newsletter alone when it stays the same', async () => {
        const { result } = await save({ reviewRequest: false });
        expect(result.newsletterChange).toBeUndefined();
        expect(setNewsletter).not.toHaveBeenCalled();
    });

    it('puts everything back when the newsletter breaks', async () => {
        rows = [
            {
                email_key: emailKey,
                id: 'refusal_1',
                kind: RefusalKind.Review,
                phone_key: null,
            },
        ];
        setNewsletter.mockRejectedValue(new Error('invented fault'));
        await expect(
            save({ newsletter: true, reminder: false }),
        ).rejects.toThrow('invented fault');
        expect(rows.map(({ id }) => id)).toEqual(['refusal_1']);
    });
});

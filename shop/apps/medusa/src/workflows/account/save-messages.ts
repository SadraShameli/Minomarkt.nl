import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { MessageChoices } from '@minomarkt/shared/shapes/account';
import { type ActorKind, RefusalKind } from '@minomarkt/shared/values/people';

import { personKeys } from '../../lib/person-key.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { MessageRefusal } from '../../modules/people/models/message-refusal.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { setNewsletter } from '../newsletter/set-newsletter.ts';

type Refusal = InferTypeOf<typeof MessageRefusal>;

type OwnKind = Exclude<RefusalKind, typeof RefusalKind.Newsletter>;

const OWN_KINDS: readonly OwnKind[] = [
    RefusalKind.Reminder,
    RefusalKind.Review,
];

const CHOICE_OF = {
    [RefusalKind.Reminder]: 'reminder',
    [RefusalKind.Review]: 'reviewRequest',
} as const satisfies Readonly<Record<OwnKind, keyof MessageChoices>>;

export interface SaveMessagesInput {
    readonly actor: {
        readonly customerId: string;
        readonly kind: typeof ActorKind.Customer;
    };
    readonly choices: MessageChoices;
}

interface Refusals {
    readonly emailKey: string | null;
    readonly phoneKey: string | null;
    readonly rows: readonly Refusal[];
}

function peopleOf(scope: MedusaContainer): PeopleService {
    return scope.resolve<PeopleService>(PEOPLE_MODULE);
}

async function readRefusals(
    scope: MedusaContainer,
    customerId: string,
): Promise<Refusals> {
    const { email, phone } = await scope
        .resolve(Modules.CUSTOMER)
        .retrieveCustomer(customerId, { select: ['id', 'email', 'phone'] });
    const { emailKey, phoneKey } = personKeys({ email, phone });
    const people = peopleOf(scope);
    const [byEmail, byPhone] = await Promise.all([
        emailKey
            ? people.listMessageRefusals({
                  email_key: emailKey,
                  kind: [...OWN_KINDS],
              })
            : [],
        phoneKey
            ? people.listMessageRefusals({
                  kind: [...OWN_KINDS],
                  phone_key: phoneKey,
              })
            : [],
    ]);
    const rows = new Map(
        [...byEmail, ...byPhone].map((row) => [row.id, row] as const),
    );
    return {
        emailKey: emailKey ?? null,
        phoneKey: phoneKey ?? null,
        rows: [...rows.values()],
    };
}

async function hasNewsletter(
    scope: MedusaContainer,
    customerId: string,
): Promise<boolean> {
    const [profile] = await peopleOf(scope).listCustomerProfiles(
        { customer_id: customerId },
        { take: 1 },
    );
    return profile?.newsletter_consent ?? false;
}

export async function readMessages(
    scope: MedusaContainer,
    customerId: string,
): Promise<MessageChoices> {
    const [{ rows }, newsletter] = await Promise.all([
        readRefusals(scope, customerId),
        hasNewsletter(scope, customerId),
    ]);
    const isRefused = (wanted: OwnKind) =>
        rows.some(({ kind }) => kind === wanted);
    return {
        newsletter,
        reminder: !isRefused(RefusalKind.Reminder),
        reviewRequest: !isRefused(RefusalKind.Review),
    };
}

const saveRefusalsStep = createStep(
    'save-message-refusals',
    async (
        { actor: { customerId }, choices }: SaveMessagesInput,
        { container },
    ) => {
        const people = peopleOf(container);
        const { emailKey, phoneKey, rows } = await readRefusals(
            container,
            customerId,
        );
        const allowed = rows.filter(
            ({ kind }) =>
                kind !== RefusalKind.Newsletter && choices[CHOICE_OF[kind]],
        );
        const refused = OWN_KINDS.filter(
            (wanted) =>
                !choices[CHOICE_OF[wanted]] &&
                !rows.some(({ kind }) => kind === wanted),
        );
        const added = await people.createMessageRefusals(
            refused.map((kind) => ({
                email_key: emailKey,
                kind,
                phone_key: phoneKey,
                time: new Date(),
            })),
        );
        const undo = {
            added: added.map(({ id }) => id),
            removed: allowed.map(({ id }) => id),
        };
        try {
            await people.softDeleteMessageRefusals(undo.removed);
        } catch (error) {
            await people.deleteMessageRefusals(undo.added);
            throw error;
        }
        return new StepResponse(undefined, undo);
    },
    async (undo, { container }) => {
        if (undo) {
            const people = peopleOf(container);
            await people.restoreMessageRefusals(undo.removed);
            await people.deleteMessageRefusals(undo.added);
        }
    },
);

const readNewsletterStep = createStep(
    'read-newsletter-choice',
    async (customerId: string, { container }) =>
        new StepResponse(await hasNewsletter(container, customerId)),
);

export const saveMessages = createWorkflow(
    'save-messages',
    (input: WorkflowData<SaveMessagesInput>) => {
        const isOn = readNewsletterStep(input.actor.customerId);
        saveRefusalsStep(input);
        const newsletterChange = when(
            { input, isOn },
            (given) => given.input.choices.newsletter !== given.isOn,
        ).then(() =>
            setNewsletter.runAsStep({
                input: transform({ input }, ({ input: given }) => ({
                    customerId: given.actor.customerId,
                    on: given.choices.newsletter,
                })),
            }),
        );
        return new WorkflowResponse({ newsletterChange });
    },
);

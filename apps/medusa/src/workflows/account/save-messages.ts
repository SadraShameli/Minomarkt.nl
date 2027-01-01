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
import type { Locale } from '@minomarkt/shared/values/locale';
import { type ActorKind, RefusalKind } from '@minomarkt/shared/values/people';

import { personKeys } from '~/lib/person-key';
import type { MessageRefusal } from '~/modules/people/models/message-refusal';
import { peopleOf } from '~/modules/people/people-of';
import { setNewsletter } from '~/workflows/newsletter/set-newsletter';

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
    readonly language: Locale;
    readonly actor: {
        readonly customerId: string;
        readonly kind: typeof ActorKind.Customer;
    };
    readonly choices: MessageChoices;
}

interface Refusals {
    readonly emailKey: string | null;
    readonly rows: readonly Refusal[];
}

async function readEmail(
    scope: MedusaContainer,
    customerId: string,
): Promise<string> {
    const { email } = await scope
        .resolve(Modules.CUSTOMER)
        .retrieveCustomer(customerId, { select: ['id', 'email'] });
    return email;
}

async function readRefusals(
    scope: MedusaContainer,
    email: string,
): Promise<Refusals> {
    const { emailKey = null } = personKeys({ email });
    const rows =
        emailKey === null
            ? []
            : await peopleOf(scope).listMessageRefusals({
                  email_key: emailKey,
                  kind: [...OWN_KINDS],
              });
    return { emailKey, rows };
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

export async function readMessageChoices(
    scope: MedusaContainer,
    email: string,
    newsletter: boolean,
): Promise<MessageChoices> {
    const { rows } = await readRefusals(scope, email);
    const isRefused = (wanted: OwnKind) =>
        rows.some(({ kind }) => kind === wanted);
    return {
        newsletter,
        reminder: !isRefused(RefusalKind.Reminder),
        reviewRequest: !isRefused(RefusalKind.Review),
    };
}

export async function readMessages(
    scope: MedusaContainer,
    customerId: string,
): Promise<MessageChoices> {
    const [email, newsletter] = await Promise.all([
        readEmail(scope, customerId),
        hasNewsletter(scope, customerId),
    ]);
    return readMessageChoices(scope, email, newsletter);
}

const saveRefusalsStep = createStep(
    'save-message-refusals',
    async (
        { actor: { customerId }, choices }: SaveMessagesInput,
        { container },
    ) => {
        const people = peopleOf(container);
        const { emailKey, rows } = await readRefusals(
            container,
            await readEmail(container, customerId),
        );
        const allowed = rows.filter(
            ({ kind }) =>
                kind !== RefusalKind.Newsletter && choices[CHOICE_OF[kind]],
        );
        const refused = OWN_KINDS.filter((wanted) => {
            const isAllowed = choices[CHOICE_OF[wanted]];
            return !isAllowed && rows.every(({ kind }) => kind !== wanted);
        });
        const added = await people.createMessageRefusals(
            refused.map((kind) => ({
                email_key: emailKey,
                kind,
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
                    language: given.language,
                    on: given.choices.newsletter,
                })),
            }),
        );
        return new WorkflowResponse({ newsletterChange });
    },
);

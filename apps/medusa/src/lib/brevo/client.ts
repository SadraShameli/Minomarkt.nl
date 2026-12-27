import { BrevoClient, BrevoError } from '@getbrevo/brevo';
import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import type { Day } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readEnvironment } from '~/environment';
import { readKey, readSettings } from '~/modules/system/settings/read';

import {
    answerOf,
    type BrevoAnswer,
    type BrevoReading,
    type BrevoResponse,
    BrevoResult,
    ContactStanding,
    isSuccess,
    unreadable,
} from './answers';

const LONGEST_WAIT_SECONDS = 5;
const MOST_TEMPLATES = 1000;
const BAD_REQUEST = 400;
const NOT_FOUND = 404;
const BY_EMAIL = 'email_id';
const LOCAL_ACCOUNT = { enabled: true, key: 'local', listId: 1, templateId: 1 };

export interface BrevoContact {
    readonly email: string;
    readonly firstName?: string | null;
    readonly lastOrderDay?: Day;
    readonly orderCount?: number;
}

export interface InviteTemplate {
    readonly html: string;
    readonly name: string;
    readonly sender: { readonly email: string; readonly name: string };
    readonly subject: string;
    readonly tag: string;
}

export interface NamedTemplate {
    readonly id: number;
    readonly name: string;
}

export interface Brevo {
    readonly canInvite: boolean;
    readonly list: string;
    readonly addToList: (contact: BrevoContact) => Promise<BrevoAnswer>;
    readonly findTemplates: () => Promise<
        BrevoReading<readonly NamedTemplate[]>
    >;
    readonly forget: (email: string) => Promise<BrevoAnswer>;
    readonly invite: (
        contact: BrevoContact,
        confirmAddress: string,
        locale: Locale,
    ) => Promise<BrevoAnswer>;
    readonly isInviteTemplate: (id: number) => Promise<BrevoReading<boolean>>;
    readonly readStanding: (
        email: string,
    ) => Promise<BrevoReading<ContactStanding>>;
    readonly removeFromList: (email: string) => Promise<BrevoAnswer>;
    readonly saveTemplate: (
        id: number | null,
        template: InviteTemplate,
    ) => Promise<BrevoReading<number>>;
    readonly updateContact: (contact: BrevoContact) => Promise<BrevoAnswer>;
}

interface BrevoSetup {
    readonly address?: string;
    readonly enabled: boolean;
    readonly key: string;
    readonly listId: number;
    readonly templateId: number | null;
    readonly templateIds?: Readonly<Partial<Record<Locale, string>>>;
}

interface Call {
    readonly withRawResponse: () => Promise<{
        readonly data: unknown;
        readonly rawResponse: {
            readonly headers: Headers;
            readonly status: number;
        };
    }>;
}

type Given = BrevoResponse & { readonly body: unknown };

const FoundContact = z.object({
    emailBlacklisted: z.boolean(),
    listIds: z.array(z.number()),
});
const SavedTemplate = z.object({ id: z.number().int().positive() });
const FoundTemplates = z.object({
    templates: z
        .array(z.object({ id: z.number(), name: z.string() }))
        .default([]),
});
const FoundTemplate = z.object({
    doiTemplate: z.boolean().default(false),
    isActive: z.boolean(),
});

async function ask(call: Call): Promise<Given> {
    try {
        const { data, rawResponse } = await call.withRawResponse();
        return {
            body: data,
            headers: rawResponse.headers,
            status: rawResponse.status,
        };
    } catch (error) {
        if (!(error instanceof BrevoError)) {
            throw error;
        }
        return {
            body: null,
            headers: error.rawResponse?.headers ?? null,
            status: error.statusCode ?? null,
        };
    }
}

async function send(call: Call): Promise<BrevoAnswer> {
    return answerOf(await ask(call));
}

function readAs<Shape extends z.ZodType>(
    given: Given,
    shape: Shape,
): BrevoReading<z.output<Shape>> {
    const body = shape.safeParse(given.body);
    return isSuccess(given.status) && body.success
        ? { ok: true, value: body.data }
        : { answer: unreadable(given), ok: false };
}

function doneWhenMissing(answer: BrevoAnswer): BrevoAnswer {
    return answer.status === NOT_FOUND
        ? { ...answer, result: BrevoResult.Accepted }
        : answer;
}

function attributesOf({ firstName, lastOrderDay, orderCount }: BrevoContact) {
    const attributes = {
        ...(firstName ? { FIRSTNAME: firstName } : {}),
        ...(lastOrderDay === undefined ? {} : { LAST_ORDER_AT: lastOrderDay }),
        ...(orderCount === undefined ? {} : { ORDER_COUNT: orderCount }),
    };
    return Object.keys(attributes).length === 0 ? {} : { attributes };
}

function idOf(text: string): number | null {
    const id = Number(text);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function openClient(apiKey: string, address?: string): BrevoClient {
    return new BrevoClient({
        apiKey,
        ...(address !== undefined && { baseUrl: address }),
        maxRetries: 0,
        timeoutInSeconds: LONGEST_WAIT_SECONDS,
    });
}

export async function readBrevoAccount(apiKey: string): Promise<void> {
    await openClient(apiKey).account.getAccount();
}

export async function readBrevoList(
    apiKey: string,
    listId: number,
): Promise<void> {
    await openClient(apiKey).contacts.getList({ listId });
}

export function connectBrevo({
    address,
    enabled,
    key,
    listId,
    templateId,
    templateIds = {},
}: BrevoSetup): Brevo {
    const { contacts, transactionalEmails } = openClient(key, address);

    async function readStanding(
        email: string,
    ): Promise<BrevoReading<ContactStanding>> {
        const given = await ask(
            contacts.getContactInfo({
                identifier: email,
                identifierType: BY_EMAIL,
            }),
        );
        if (given.status === NOT_FOUND) {
            return { ok: true, value: ContactStanding.Unknown };
        }
        const contact = readAs(given, FoundContact);
        if (!contact.ok) {
            return contact;
        }
        const { emailBlacklisted, listIds } = contact.value;
        return {
            ok: true,
            value:
                listIds.includes(listId) && !emailBlacklisted
                    ? ContactStanding.Subscribed
                    : ContactStanding.Unsubscribed,
        };
    }

    return {
        canInvite: enabled && templateId !== null,
        list: String(listId),
        readStanding,

        addToList: (contact) =>
            send(
                contacts.createContact({
                    ...attributesOf(contact),
                    email: contact.email,
                    emailBlacklisted: false,
                    listIds: [listId],
                    updateEnabled: true,
                }),
            ),

        invite: async (contact, confirmAddress, locale) => {
            if (templateId === null) {
                throw new Error('Brevo has no template for the invitation yet');
            }
            const answer = await send(
                contacts.createDoiContact({
                    ...attributesOf(contact),
                    email: contact.email,
                    includeListIds: [listId],
                    redirectionUrl: confirmAddress,
                    templateId: idOf(templateIds[locale] ?? '') ?? templateId,
                }),
            );
            return answer.result === BrevoResult.Accepted
                ? { ...answer, result: BrevoResult.Invited }
                : answer;
        },

        updateContact: async (contact) =>
            doneWhenMissing(
                await send(
                    contacts.updateContact({
                        ...attributesOf(contact),
                        identifier: contact.email,
                        identifierType: BY_EMAIL,
                    }),
                ),
            ),

        removeFromList: async (email) => {
            const answer = await send(
                contacts.removeContactFromList({
                    body: { emails: [email] },
                    listId,
                }),
            );
            if (answer.status !== BAD_REQUEST) {
                return answer;
            }
            const standing = await readStanding(email);
            return standing.ok && standing.value !== ContactStanding.Subscribed
                ? { ...answer, result: BrevoResult.Accepted }
                : answer;
        },

        forget: async (email) =>
            doneWhenMissing(
                await send(
                    contacts.deleteContact({
                        identifier: email,
                        identifierType: BY_EMAIL,
                    }),
                ),
            ),

        findTemplates: async () => {
            const found = readAs(
                await ask(
                    transactionalEmails.getSmtpTemplates({
                        limit: MOST_TEMPLATES,
                    }),
                ),
                FoundTemplates,
            );
            return found.ok
                ? { ok: true, value: found.value.templates }
                : found;
        },

        saveTemplate: async (id, { html, name, sender, subject, tag }) => {
            const content = {
                htmlContent: html,
                isActive: true,
                sender: { ...sender },
                subject,
                tag,
                templateName: name,
            };
            if (id === null) {
                const saved = readAs(
                    await ask(transactionalEmails.createSmtpTemplate(content)),
                    SavedTemplate,
                );
                return saved.ok ? { ok: true, value: saved.value.id } : saved;
            }
            const answer = await send(
                transactionalEmails.updateSmtpTemplate({
                    ...content,
                    templateId: id,
                }),
            );
            return answer.result === BrevoResult.Accepted
                ? { ok: true, value: id }
                : { answer, ok: false };
        },

        isInviteTemplate: async (id) => {
            const found = readAs(
                await ask(
                    transactionalEmails.getSmtpTemplate({ templateId: id }),
                ),
                FoundTemplate,
            );
            return found.ok
                ? {
                      ok: true,
                      value: found.value.isActive && found.value.doiTemplate,
                  }
                : found;
        },
    };
}

export function mayAskBrevo(): boolean {
    return (
        readEnvironment().BREVO_API_ROOT !== undefined ||
        mayLeave(OutsideService.Brevo)
    );
}

export async function isNewsletterOn(): Promise<boolean> {
    return (
        mayAskBrevo() && (await readSettings(SettingGroup.Newsletter)).enabled
    );
}

export async function openBrevo(): Promise<Brevo | null> {
    const { BREVO_API_ROOT: address } = readEnvironment();
    if (address !== undefined) {
        return connectBrevo({ ...LOCAL_ACCOUNT, address });
    }
    if (!mayAskBrevo()) {
        return null;
    }
    const [settings, key] = await Promise.all([
        readSettings(SettingGroup.Newsletter),
        readKey(SettingGroup.Newsletter, 'brevoKey'),
    ]);
    const listId = idOf(settings.brevoListId);
    return key.ok && listId !== null
        ? connectBrevo({
              enabled: settings.enabled,
              key: key.value,
              listId,
              templateId: idOf(settings.brevoTemplateId),
              templateIds: settings.brevoTemplateIds,
          })
        : null;
}

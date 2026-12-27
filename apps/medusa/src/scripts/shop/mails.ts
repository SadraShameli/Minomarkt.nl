import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as waitFor } from 'node:timers/promises';

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    type MailMessage,
    MESSAGES,
    renderMail,
    type ShopDetails,
    type SmsMessage,
} from '@minomarkt/emails';
import { Look, mailInLook } from '@minomarkt/emails/lib/look';
import { samples } from '@minomarkt/emails/samples/index';
import type { Sample } from '@minomarkt/emails/samples/sample';
import { withDishesOf } from '@minomarkt/emails/samples/with-order';
import { cleanPhone } from '@minomarkt/shared/phone';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readSendFault, SendFaultName } from '~/lib/sending';
import { STAFF_MODULE } from '~/modules/staff/index';
import type { StaffService } from '~/modules/staff/service';
import { isSmsOn } from '~/modules/system/settings/services-on';
import { readShopDetails } from '~/workflows/messages/shop-details';
import { sendTestMail } from '~/workflows/messages/test-mail';
import {
    sendTestSms,
    type TestSms,
    testSmsText,
} from '~/workflows/messages/test-sms';
import { readCustomerOrder } from '~/workflows/orders/read/customer-order';
import { findRecord } from '~/workflows/staff-orders/read/find-record';

import {
    defineCommand,
    defineWork,
    NoInput,
} from '../shop-runner/define-command.ts';
import { logWork } from '../shop-runner/log-work.ts';

const PAUSE_MS = 1000;

const Kinds = z
    .string()
    .transform((text) =>
        text
            .split(',')
            .map((kind) => kind.trim())
            .filter((kind) => kind !== ''),
    )
    .optional();

const SendInput = z.strictObject({
    only: Kinds,
    order: z
        .string()
        .regex(/^\d{1,9}$/)
        .optional(),
    to: z.email(),
});

type SendInput = z.infer<typeof SendInput>;

const SmsInput = z.strictObject({
    only: z.string().trim().default(MessageKind.OrderReadySms),
    to: z.string().transform((typed, context) => {
        const phone = cleanPhone(typed);
        if (phone === null) {
            context.addIssue({ code: 'custom' });
            return z.NEVER;
        }
        return phone;
    }),
});

interface Listed<Message> {
    readonly message: Message;
    readonly number: string;
    readonly sample: Sample;
}

function listAll(): Listed<MailMessage | SmsMessage>[] {
    const all = MESSAGES.entries.flatMap((message) => {
        const own = samples[message.kind] ?? [];
        if (own.length === 0) {
            throw new Error(`${message.kind} heeft geen verzonnen gegevens.`);
        }
        return own.map((sample) => ({ message, sample }));
    });
    const width = String(all.length).length;
    return all.map((entry, index) => ({
        ...entry,
        number: String(index + 1).padStart(width, '0'),
    }));
}

function listMails(only: SendInput['only']): Listed<MailMessage>[] {
    const mails = listAll().flatMap(({ message, ...entry }) =>
        message.channel === MessageChannel.Email ? [{ ...entry, message }] : [],
    );
    if (only === undefined) {
        return mails;
    }
    const known = new Set<string>(mails.map(({ message }) => message.kind));
    const unknown = only.filter((kind) => !known.has(kind));
    if (only.length === 0 || unknown.length > 0) {
        throw new Error(
            `Deze e-mail bestaat niet: ${unknown.join(', ') || 'only='}. Alle namen staan in "mails list".`,
        );
    }
    return mails.filter(({ message }) => only.includes(message.kind));
}

function findSms(kind: string): TestSms {
    for (const { message, sample } of listAll()) {
        if (message.channel === MessageChannel.Sms && message.kind === kind) {
            return { message, values: sample.values };
        }
    }
    throw new Error(
        `Deze sms bestaat niet: ${kind}. Alle namen staan in "mails list".`,
    );
}

async function requireSmsOn(): Promise<void> {
    if (!(await isSmsOn({ fresh: true }))) {
        throw new Error(
            'Sms staat uit: de Bird-sleutel ontbreekt of de schakelaar staat uit. Klanten krijgen ook geen sms.',
        );
    }
}

async function requireStaffAddress(
    scope: MedusaContainer,
    to: string,
): Promise<string> {
    const members = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listStaffMembers({ on: true, removed_at: null });
    const member = members.find(
        ({ email }) => email.toLowerCase() === to.toLowerCase(),
    );
    if (member === undefined) {
        throw new Error(
            'Testmails gaan alleen naar het e-mailadres van een medewerker.',
        );
    }
    return member.email;
}

async function readShop(): Promise<ShopDetails> {
    const shop = await readShopDetails();
    if (shop.email === '') {
        throw new Error(
            'Vul eerst bij de instellingen het e-mailadres van de winkel in.',
        );
    }
    return shop;
}

async function chooseMails(
    scope: MedusaContainer,
    { only, order }: SendInput,
): Promise<Listed<MailMessage>[]> {
    const mails = listMails(only);
    if (order === undefined) {
        return mails;
    }
    const { order_id: orderId } = await findRecord(scope, order);
    const ordered = await readCustomerOrder(scope, orderId);
    return mails.map((mail) => ({
        ...mail,
        sample: withDishesOf(mail.sample, ordered),
    }));
}

const SMS_FAULTS: Readonly<Partial<Record<SendFaultName, string>>> = {
    [SendFaultName.HeldBack]:
        'deze winkel is niet live en mag niet naar dit nummer sturen',
    [SendFaultName.KeyMissing]: 'de sleutel van Bird ontbreekt',
    [SendFaultName.KeyRefused]: 'Bird weigert de sleutel',
    [SendFaultName.NoAnswer]:
        'Bird gaf geen antwoord. Kijk eerst of de sms toch is aangekomen',
    [SendFaultName.NoCredit]: 'het tegoed bij Bird is op',
    [SendFaultName.ReceiverBlocked]: 'Bird weigert dit nummer',
    [SendFaultName.ReceiverWrong]: 'dit nummer kan geen sms krijgen',
};

async function sendSms(
    sms: TestSms,
    shop: ShopDetails,
    to: string,
): Promise<void> {
    try {
        await sendTestSms(sms, shop, to);
    } catch (error) {
        const fault = readSendFault(error);
        if (fault === null) {
            throw error;
        }
        throw new Error(
            `De sms is niet verstuurd: ${SMS_FAULTS[fault.name] ?? 'Bird nam de sms niet aan'}.`,
            { cause: error },
        );
    }
}

function faultText(error: unknown): string {
    const fault = readSendFault(error);
    if (fault === null) {
        throw error;
    }
    switch (fault.name) {
        case SendFaultName.HeldBack: {
            return 'deze winkel is niet live en mag niet naar dit adres sturen';
        }
        case SendFaultName.KeyMissing:
        case SendFaultName.KeyRefused: {
            return 'de sleutel van Lettermint ontbreekt of werkt niet';
        }
        case SendFaultName.ReceiverBlocked:
        case SendFaultName.ReceiverWrong: {
            return 'Lettermint weigert dit adres';
        }
        case SendFaultName.Busy:
        case SendFaultName.KeyReused:
        case SendFaultName.NoAnswer:
        case SendFaultName.NoCredit:
        case SendFaultName.Rejected:
        case SendFaultName.TooMany: {
            return 'Lettermint nam de e-mail niet aan';
        }
    }
}

async function sendAll(
    mails: readonly Listed<MailMessage>[],
    shop: ShopDetails,
    to: string,
): Promise<string[]> {
    const sent: string[] = [];
    for (const { message, number, sample } of mails) {
        if (sent.length > 0) {
            await waitFor(PAUSE_MS);
        }
        try {
            sent.push(
                await sendTestMail(
                    { message, number, values: sample.values },
                    shop,
                    to,
                ),
            );
        } catch (error) {
            throw new Error(
                `Gestopt bij ${number} (${message.kind}): ${faultText(error)}. Er zijn ${sent.length} testmails verstuurd.`,
                { cause: error },
            );
        }
    }
    return sent;
}

async function writeFiles(
    folder: string,
    { message, number, sample: { values } }: ReturnType<typeof listAll>[number],
    shop: ShopDetails,
): Promise<void> {
    const file = (end: string): string =>
        path.join(folder, `${number}-${message.kind}.${end}`);
    if (message.channel === MessageChannel.Sms) {
        await writeFile(file('txt'), message.write(values, shop));
        return;
    }
    const { html, subject, text } = await renderMail(message, values, shop);
    await Promise.all([
        ...Object.values(Look).map((look) =>
            writeFile(file(`${look}.html`), mailInLook(html, look)),
        ),
        writeFile(file('txt'), `${subject}\n\n${text}`),
    ]);
}

export default defineCommand({
    summary: 'Alle e-mails als test',
    works: {
        export: defineWork({
            changes: false,
            input: NoInput,
            run: async () => {
                const shop = await readShopDetails();
                const folder = await mkdtemp(path.join(tmpdir(), 'mails-'));
                const all = listAll();
                for (const entry of all) {
                    await writeFiles(folder, entry, shop);
                }
                return {
                    lines: [`${all.length} berichten staan in ${folder}.`],
                };
            },
            summary:
                'Schrijft elke e-mail (licht, donker en als tekst) en elke sms naar bestanden',
        }),
        list: defineWork({
            changes: false,
            input: NoInput,
            run: async () => ({
                rows: listAll().map(({ message, number, sample }) => ({
                    nummer: number,
                    naam: message.label,
                    variant: sample.name,
                    soort: message.kind,
                    kanaal: message.channel,
                })),
            }),
            summary: 'Toont alle e-mails en sms’en met hun naam',
        }),
        send: defineWork({
            changes: true,
            input: SendInput,
            run: async ({ scope }, input) => {
                const to = await requireStaffAddress(scope, input.to);
                const [mails, shop] = await Promise.all([
                    chooseMails(scope, input),
                    readShop(),
                ]);
                const sent = await sendAll(mails, shop, to);
                return {
                    lines: [
                        ...sent,
                        `${sent.length} testmails verstuurd naar ${to}.`,
                    ],
                };
            },
            summary:
                'Stuurt elke e-mail als test naar een medewerker: to=<e-mailadres> [only=<soorten>] [order=<nummer>, voor de gerechten van die bestelling]',
            test: async ({ scope }, input) => {
                const to = await requireStaffAddress(scope, input.to);
                const mails = await chooseMails(scope, input);
                return {
                    lines: [
                        ...mails.map(
                            ({ message, number, sample }) =>
                                `${number} ${message.label}, ${sample.name}`,
                        ),
                        `${mails.length} testmails zouden naar ${to} gaan.`,
                    ],
                };
            },
            withoutPerson: true,
        }),
        sms: defineWork({
            action: StaffAction.JobRun,
            changes: true,
            input: SmsInput,
            run: async (context, { only, to }) => {
                const sms = findSms(only);
                await requireSmsOn();
                const shop = await readShopDetails();
                await logWork(context, `test-sms:${only}`, () =>
                    sendSms(sms, shop, to),
                );
                return { lines: [`Verstuurd: ${testSmsText(sms, shop)}`] };
            },
            summary:
                'Stuurt één sms als test, met verzonnen gegevens: to=<telefoonnummer> [only=<soort>]',
            test: async (_context, { only }) => {
                const sms = findSms(only);
                await requireSmsOn();
                return {
                    lines: [
                        `Deze sms zou gaan: ${testSmsText(sms, await readShopDetails())}`,
                    ],
                };
            },
        }),
    },
});

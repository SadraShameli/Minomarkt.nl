import { setTimeout as waitFor } from 'node:timers/promises';

import type { MedusaContainer } from '@medusajs/framework/types';
import type { MailMessage, ShopDetails } from '@minomarkt/emails';
import { withDishesOf } from '@minomarkt/emails/samples/with-order';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { listAll, type Listed } from '~/cli/commands/mails/list-all';
import { ui } from '~/cli/ui';
import { changeWithoutPerson, CONFIRM_ARGS } from '~/cli/work';
import { readSendFault, SendFaultName } from '~/lib/sending';
import { STAFF_MODULE } from '~/modules/staff/index';
import type { StaffService } from '~/modules/staff/service';
import { readShopDetails } from '~/workflows/messages/shop-details';
import { sendTestMail } from '~/workflows/messages/test-mail';
import { readCustomerOrder } from '~/workflows/orders/read/customer-order';
import { findRecord } from '~/workflows/staff-orders/read/find-record';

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

const SendInput = z.object({
    only: Kinds,
    order: z
        .string()
        .regex(/^\d{1,9}$/)
        .optional(),
    to: z.email(),
});

type SendInput = z.infer<typeof SendInput>;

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
            `Deze e-mail bestaat niet: ${unknown.join(', ') || '--only'}. Alle namen staan in "mails list".`,
        );
    }
    return mails.filter(({ message }) => only.includes(message.kind));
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
        case SendFaultName.MailsRefused: {
            return 'Lettermint neemt nu geen e-mails aan. Misschien zijn de e-mails van deze maand op';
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

export const command = defineCommand({
    args: {
        ...CONFIRM_ARGS,
        only: {
            description: 'Only these kinds, with a comma between them',
            type: 'string',
        },
        order: {
            description: 'Order number of which the dishes are shown',
            type: 'string',
        },
        to: {
            description: 'Email address of a staff member',
            required: true,
            type: 'string',
            valueHint: 'email',
        },
    },
    meta: {
        description: 'Send every mail as a test to a staff member',
        name: 'send',
    },
    run: ({ args }) =>
        changeWithoutPerson(args, {
            input: SendInput,
            preview: async (scope, input) => {
                const to = await requireStaffAddress(scope, input.to);
                const mails = await chooseMails(scope, input);
                ui.lines([
                    ...mails.map(
                        ({ message, number, sample }) =>
                            `${number} ${message.label}, ${sample.name}`,
                    ),
                    `${mails.length} testmails zouden naar ${to} gaan.`,
                ]);
            },
            run: async (scope, input) => {
                const to = await requireStaffAddress(scope, input.to);
                const [mails, shop] = await Promise.all([
                    chooseMails(scope, input),
                    readShop(),
                ]);
                const sent = await sendAll(mails, shop, to);
                ui.lines([
                    ...sent,
                    `${sent.length} testmails verstuurd naar ${to}.`,
                ]);
            },
        }),
});

import type { ShopDetails } from '@minomarkt/emails';
import { cleanPhone } from '@minomarkt/shared/phone';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { listAll } from '~/cli/commands/mails/list-all';
import { logWork } from '~/cli/log-work';
import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS } from '~/cli/work';
import { readSendFault, SendFaultName } from '~/lib/sending';
import { isSmsOn } from '~/modules/system/settings/services-on';
import { readShopDetails } from '~/workflows/messages/shop-details';
import {
    sendTestSms,
    type TestSms,
    testSmsText,
} from '~/workflows/messages/test-sms';

const SmsInput = z.object({
    only: z.string().trim(),
    to: z.string().transform((typed, context) => {
        const phone = cleanPhone(typed);
        if (phone === null) {
            context.addIssue({ code: 'custom' });
            return z.NEVER;
        }
        return phone;
    }),
});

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

export const command = defineCommand({
    args: {
        ...CHANGE_ARGS,
        only: {
            default: MessageKind.OrderReadySms,
            description: 'Kind of SMS, as "mails list" shows it',
            type: 'string',
        },
        to: {
            description: 'Phone number that gets it',
            required: true,
            type: 'string',
        },
    },
    meta: {
        description: 'Send one SMS as a test, with invented data',
        name: 'sms',
    },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.JobRun,
            input: SmsInput,
            preview: async (_scope, { only }) => {
                const sms = findSms(only);
                await requireSmsOn();
                ui.lines([
                    `Deze sms zou gaan: ${testSmsText(sms, await readShopDetails())}`,
                ]);
            },
            run: async (context, { only, to }) => {
                const sms = findSms(only);
                await requireSmsOn();
                const shop = await readShopDetails();
                await logWork(context, `test-sms:${only}`, () =>
                    sendSms(sms, shop, to),
                );
                ui.lines([`Verstuurd: ${testSmsText(sms, shop)}`]);
            },
        }),
});

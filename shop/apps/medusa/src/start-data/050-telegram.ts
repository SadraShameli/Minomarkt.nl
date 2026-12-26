import type { ExecArgs } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    BotKey,
    botKeyName,
    ChatService,
} from '@minomarkt/shared/settings/telegram';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import {
    staff,
    type StaffKey,
} from '../../../../infra/start-data/data/customers.ts';
import { telegramChats } from '../../../../infra/start-data/data/settings.ts';
import { readEnvironment } from '../environment';
import { findMember, toStaffPerson } from '../modules/staff/access/staff-person';
import { STAFF_MODULE } from '../modules/staff';
import type { StaffService } from '../modules/staff/service';
import { readSettings } from '../modules/system/settings/read';
import { TELEGRAM_MODULE } from '../modules/telegram';
import type { TelegramService } from '../modules/telegram/service';
import { startSaving } from '../workflows/settings/change-settings';
import { telegramSetup } from '../workflows/telegram/telegram-setup';

type Container = ExecArgs['container'];

const BOT = 'proefbot';
const TOKEN = '7000000001:invented-token-of-the-pretend-telegram';

const NUMBERS = {
    eigenaar: '1001',
    medewerker: '1002',
    'uit-dienst': null,
} as const satisfies Record<StaffKey, string | null>;

const OWN_CHATS = staff.flatMap(({ firstName, key }) => {
    const chatId = NUMBERS[key];
    return chatId === null
        ? []
        : [
              {
                  chatId,
                  events: [],
                  forms: [],
                  isOn: true,
                  isSilent: false,
                  label: `Privé ${firstName}`,
              },
          ];
});

async function linkStaff(container: Container): Promise<void> {
    const service = container.resolve<StaffService>(STAFF_MODULE);
    for (const { email, key } of staff) {
        const number = NUMBERS[key];
        const [member] = await service.listStaffMembers(
            { email },
            { relations: ['accounts'], take: 1 },
        );
        if (number !== null && member && member.accounts.length === 0) {
            await service.createStaffAccounts({
                staff_member_id: member.id,
                telegram_user_id: number,
            });
        }
    }
}

async function readOwner(container: Container): Promise<StaffPerson> {
    const email = staff.find(({ key }) => key === 'eigenaar')?.email ?? '';
    const [owner] = await container
        .resolve<StaffService>(STAFF_MODULE)
        .listStaffMembers({ email }, { select: ['id'], take: 1 });
    const member = owner && (await findMember(container, { id: owner.id }));
    if (!member) {
        throw new Error('The owner of the example shop does not exist');
    }
    return toStaffPerson(member, true);
}

async function addChats(container: Container): Promise<void> {
    const telegram = container.resolve<TelegramService>(TELEGRAM_MODULE);
    for (const chat of [...telegramChats, ...OWN_CHATS]) {
        const { chatId, events, forms, isOn, isSilent, label } = chat;
        const [known] = await telegram.listTelegramChats(
            { bot: BOT, chat_id: chatId },
            { select: ['id'], take: 1 },
        );
        if (!known) {
            await telegram.createTelegramChats({
                bot: BOT,
                chat_id: chatId,
                events: [...events],
                forms: [...forms],
                label,
                on: isOn,
                silent: isSilent,
            });
        }
    }
}

export default async function loadTelegram({
    container,
}: ExecArgs): Promise<void> {
    if (readEnvironment().TELEGRAM_API_ROOT === undefined) {
        container
            .resolve(ContainerRegistrationKeys.LOGGER)
            .warn('Overgeslagen: Telegram, want de nep-Telegram draait niet');
        return;
    }
    await linkStaff(container);
    await addChats(container);
    const owner = await readOwner(container);
    const { bots } = await readSettings(SettingGroup.Telegram);
    if (bots.length === 0) {
        await startSaving(container, owner, SettingGroup.Telegram, {
            content: {
                bots: [
                    {
                        enabled: true,
                        id: BOT,
                        localWebhookUrl: '',
                        type: ChatService.Telegram,
                    },
                ],
            },
            keys: { [botKeyName(BOT, BotKey.Token)]: TOKEN },
            version: null,
        });
    }
    await telegramSetup(container).run({ input: { person: owner } });
}

import {
    CHAT_MESSAGES,
    ChatAudience,
    MESSAGES,
    type ShopDetails,
} from '@minomarkt/emails';
import { ALERT_MAILS, ALERT_VALUES } from '@minomarkt/emails/lib/alerts';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { MessagesSettings } from '@minomarkt/shared/settings/messages';
import {
    AlertKind,
    MessageChannel,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { STAFF_MODULE } from '../../modules/staff/index.ts';
import type { StaffService } from '../../modules/staff/service.ts';
import type { NewMessage } from '../../modules/system/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { TELEGRAM_MODULE } from '../../modules/telegram/index.ts';
import type { TelegramService } from '../../modules/telegram/service.ts';
import {
    personMessage,
    readUsable,
    type Subject,
    subjectText,
} from './person-message.ts';
import { saveMessages, undoMessages } from './save-messages.ts';
import { sealContent } from './saved-content.ts';
import { readShopDetails } from './shop-details.ts';

const GROUP_CHAT_PREFIX = '-';

export const AlertPlace = {
    Dashboard: 'dashboard',
    Mailbox: 'mailbox',
} as const;

export type AlertPlace = (typeof AlertPlace)[keyof typeof AlertPlace];

const ON_THE_CARD: ReadonlySet<AlertKind> = new Set([
    AlertKind.OrderCancelled,
    AlertKind.OrderNew,
    AlertKind.WelcomeTwice,
]);

export interface AlertSubject extends Subject {
    readonly event?: string;
}

export interface AlertOptions {
    readonly exceptChats?: readonly string[];
    readonly mailbox?: string;
}

export interface AlertInput extends AlertOptions {
    readonly kind: AlertKind;
    readonly subject: AlertSubject;
    readonly values: object;
}

interface Alert extends AlertInput {
    readonly key: string;
    readonly now: Date;
    readonly settings: MessagesSettings;
    readonly shop: ShopDetails;
}

interface Chat {
    readonly bot: string;
    readonly chat_id: string;
    readonly forms: readonly string[];
    readonly id: string;
}

function keyOf(kind: AlertKind, { event, id }: AlertSubject): string {
    return ['alert', kind, id, event]
        .filter((part) => part !== undefined)
        .join(':');
}

function dashboardMessage({ key, kind, now, subject }: Alert): NewMessage {
    return {
        channel: MessageChannel.Dashboard,
        dueAt: now,
        key: `${key}:${AlertPlace.Dashboard}`,
        kind,
        person: null,
        place: AlertPlace.Dashboard,
        receiver: null,
        result: null,
        sentAt: now,
        state: MessageState.Sent,
        subject: subjectText(subject),
        values: null,
    };
}

function isAboutMail({ kind, values }: AlertInput): boolean {
    return (
        kind === AlertKind.MessageFailed &&
        ALERT_VALUES[kind].parse(values).channel === MessageChannel.Email
    );
}

async function mailboxMessages(
    scope: MedusaContainer,
    alert: Alert,
): Promise<NewMessage[]> {
    const { key, kind, mailbox, now, settings, shop, subject, values } = alert;
    const mailKind = ALERT_MAILS[kind];
    if (
        mailKind === null ||
        !settings.kinds[mailKind] ||
        isAboutMail(alert)
    ) {
        return [];
    }
    const message = MESSAGES.find(mailKind);
    const { email } = await readUsable(scope, {
        email: mailbox ?? settings.shopMailbox,
    });
    return [
        personMessage({
            dueAt: now,
            key: `${key}:${AlertPlace.Mailbox}`,
            message,
            place: AlertPlace.Mailbox,
            receiver: email,
            shop,
            sms: null,
            subject,
            values: message.values.parse(values),
        }),
    ];
}

async function readChats(
    scope: MedusaContainer,
    { exceptChats = [], kind, values }: Alert,
): Promise<Chat[]> {
    const [{ bots }, chats] = await Promise.all([
        readSettings(SettingGroup.Telegram),
        scope
            .resolve<TelegramService>(TELEGRAM_MODULE)
            .listTelegramChats({ on: true }),
    ]);
    const botsOn = new Set(
        bots.filter(({ enabled }) => enabled).map(({ id }) => id),
    );
    const form =
        kind === AlertKind.RequestNew
            ? ALERT_VALUES[kind].parse(values).request.form
            : null;
    return chats.filter(
        ({ bot, forms, id }) =>
            botsOn.has(bot) &&
            !exceptChats.includes(id) &&
            (form === null || forms.includes(form)),
    );
}

async function readOwnersChats(scope: MedusaContainer): Promise<Set<string>> {
    const owners = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listStaffMembers(
            { on: true, removed_at: null, role: Role.Owner },
            { relations: ['accounts'] },
        );
    return new Set(
        owners.flatMap(({ accounts }) =>
            accounts.map(({ telegram_user_id }) => telegram_user_id),
        ),
    );
}

async function chatsForAudience(
    scope: MedusaContainer,
    chats: readonly Chat[],
    audience: ChatAudience,
): Promise<readonly Chat[]> {
    switch (audience) {
        case ChatAudience.Everyone:
            return chats;
        case ChatAudience.Groups:
            return chats.filter(({ chat_id }) =>
                chat_id.startsWith(GROUP_CHAT_PREFIX),
            );
        case ChatAudience.Owners: {
            const owners = await readOwnersChats(scope);
            return chats.filter(({ chat_id }) => owners.has(chat_id));
        }
    }
}

export function chatMessage({
    dueAt,
    key,
    kind,
    place,
    shop,
    subject,
    values,
}: Pick<NewMessage, 'dueAt' | 'key' | 'kind'> & {
    readonly place: string;
    readonly shop: ShopDetails;
    readonly subject: Subject;
    readonly values: unknown;
}): NewMessage {
    return {
        channel: MessageChannel.Telegram,
        dueAt,
        key,
        kind,
        person: null,
        place,
        receiver: null,
        result: null,
        sentAt: null,
        state: MessageState.Open,
        subject: subjectText(subject),
        values: sealContent({ shop, sms: null, values }),
    };
}

async function chatMessages(
    scope: MedusaContainer,
    alert: Alert,
): Promise<NewMessage[]> {
    const { key, kind, now, settings, shop, subject, values } = alert;
    if (ON_THE_CARD.has(kind) || !settings.chatAlerts[kind]) {
        return [];
    }
    const chats = await readChats(scope, alert);
    if (chats.length === 0) {
        return [];
    }
    const message = CHAT_MESSAGES.find(kind);
    const checked = message.values.parse(values);
    const wanted = await chatsForAudience(scope, chats, message.audience);
    return wanted.map(({ id }) =>
        chatMessage({
            dueAt: now,
            key: `${key}:${id}`,
            kind,
            place: id,
            shop,
            subject,
            values: checked,
        }),
    );
}

export async function prepareAlert(
    scope: MedusaContainer,
    input: AlertInput,
): Promise<NewMessage[]> {
    const { kind, subject } = input;
    const [settings, shop] = await Promise.all([
        readSettings(SettingGroup.Messages),
        readShopDetails(),
    ]);
    const alert: Alert = {
        ...input,
        key: keyOf(kind, subject),
        now: new Date(),
        settings,
        shop,
        values: ALERT_VALUES[kind].parse({ ...input.values, alert: kind }),
    };
    return [
        dashboardMessage(alert),
        ...(await mailboxMessages(scope, alert)),
        ...(await chatMessages(scope, alert)),
    ];
}

const raiseAlertStep = createStep(
    'raise-alert',
    async (input: AlertInput, step) => {
        const added = await saveMessages(
            step,
            await prepareAlert(step.container, input),
        );
        const ids = added.map(({ id }) => id);
        return new StepResponse({ ids }, ids);
    },
    async (ids, step) => {
        await undoMessages(step, ids);
    },
);

export function raiseAlert(
    kind: AlertKind,
    subject: AlertSubject | WorkflowData<AlertSubject>,
    values: object,
    options: AlertOptions = {},
) {
    return raiseAlertStep({ ...options, kind, subject, values });
}

export const raiseAlertAlone = createWorkflow(
    'raise-alert',
    (input: WorkflowData<AlertInput>) =>
        new WorkflowResponse(raiseAlertStep(input)),
);

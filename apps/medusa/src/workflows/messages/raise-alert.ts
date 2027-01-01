import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    CHAT_MESSAGES,
    ChatAudience,
    MESSAGES,
    type ShopDetails,
} from '@minomarkt/emails';
import {
    ALERT_MAILS,
    ALERT_VALUES,
    KeyedService,
} from '@minomarkt/emails/lib/alerts';
import { MailMonth, PART_OF_MAIL } from '@minomarkt/shared/mail-month';
import type { MessagesSettings } from '@minomarkt/shared/settings/messages';
import {
    ALERT_GROUPS,
    AlertGroup,
    AlertKind,
    MessageChannel,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { textOrNull } from '~/lib/text-or-null';
import { STAFF_MODULE } from '~/modules/staff/index';
import type { StaffService } from '~/modules/staff/service';
import type { NewMessage } from '~/modules/system/service';
import { readSettings } from '~/modules/system/settings/read';

import { isMessageOn, ON_THE_CARD } from './message-switches';
import { type OpenChat, readOpenChats } from './open-chats';
import { peopleIn } from './people-in-content';
import { personMessage, type Subject, subjectText } from './person-message';
import { saveMessages, undoMessages } from './save-messages';
import { sealContent } from './saved-content';
import { readShopDetails } from './shop-details';

const GROUP_CHAT_PREFIX = '-';

export const AlertPlace = {
    Dashboard: 'dashboard',
    Mailbox: 'mailbox',
} as const;

export type AlertPlace = (typeof AlertPlace)[keyof typeof AlertPlace];

export interface AlertSubject extends Subject {
    readonly event?: string;
}

export interface AlertOptions {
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

export function alertKey(kind: AlertKind, { event, id }: AlertSubject): string {
    return ['alert', kind, id, event]
        .filter((part) => part !== undefined)
        .join(':');
}

export function dashboardKey(kind: AlertKind, subject: AlertSubject): string {
    return `${alertKey(kind, subject)}:${AlertPlace.Dashboard}`;
}

function dashboardMessage({ kind, now, subject }: Alert): NewMessage {
    return {
        about: [],
        channel: MessageChannel.Dashboard,
        dueAt: now,
        key: dashboardKey(kind, subject),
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
    if (kind === AlertKind.KeysUnreadable) {
        const { service } = ALERT_VALUES[kind].parse(values);
        return service === KeyedService.Lettermint;
    }
    if (kind === AlertKind.MessageFailed) {
        const { channel } = ALERT_VALUES[kind].parse(values);
        return channel === MessageChannel.Email;
    }
    return kind === AlertKind.MailLimitReached;
}

function isAboutTelegram({ kind, values }: AlertInput): boolean {
    if (kind === AlertKind.KeysUnreadable) {
        const { service } = ALERT_VALUES[kind].parse(values);
        return service === KeyedService.Telegram;
    }
    if (kind === AlertKind.MessageFailed) {
        const { channel } = ALERT_VALUES[kind].parse(values);
        return channel === MessageChannel.Telegram;
    }
    return false;
}

function isWorking({ last_fault }: OpenChat): boolean {
    return last_fault === null;
}

function isLeftToChats(alert: Alert, chats: readonly OpenChat[]): boolean {
    return (
        alert.kind !== AlertKind.RequestNew &&
        ALERT_GROUPS[alert.kind] === AlertGroup.Technical &&
        !isAboutTelegram(alert) &&
        chats.some(
            (chat) =>
                isWorking(chat) && chat.alerts.includes(AlertGroup.Technical),
        )
    );
}

function mailboxMessages(
    alert: Alert,
    chats: readonly OpenChat[],
): NewMessage[] {
    const { key, kind, mailbox, now, settings, shop, subject, values } = alert;
    const mailKind = ALERT_MAILS[kind];
    if (
        mailKind === null ||
        !isMessageOn(settings, mailKind) ||
        isAboutMail(alert) ||
        isLeftToChats(alert, chats)
    ) {
        return [];
    }
    const message = MESSAGES.find(mailKind);
    const email = textOrNull((mailbox ?? settings.shopMailbox).trim());
    const part = PART_OF_MAIL[mailKind];
    const checkMailLimit =
        part !== null && (chats.length > 0 || part === MailMonth.Strangers);
    return [
        personMessage({
            checkMailLimit,
            dueAt: now,
            key: `${key}:${AlertPlace.Mailbox}`,
            message,
            place: AlertPlace.Mailbox,
            receiver: email,
            shop,
            sms: null,
            subject,
            values,
        }),
    ];
}

const FOR_OWNERS: ReadonlySet<AlertKind> = new Set([
    AlertKind.EraseFailed,
    AlertKind.FiguresDiffer,
]);

async function readChats(
    scope: MedusaContainer,
    { kind, values }: Alert,
): Promise<readonly OpenChat[]> {
    const chats = await readOpenChats(scope);
    if (kind === AlertKind.RequestNew) {
        const { form } = ALERT_VALUES[kind].parse(values).request;
        return chats.filter(({ forms }) => forms.includes(form));
    }
    const open =
        kind === AlertKind.BotBlocked || kind === AlertKind.BotRemoved
            ? chats.filter(({ last_fault }) => last_fault !== kind)
            : chats;
    const group = ALERT_GROUPS[kind];
    const wanted = open.filter(({ alerts }) => alerts.includes(group));
    if (group !== AlertGroup.Technical || wanted.some(isWorking)) {
        return wanted;
    }
    return FOR_OWNERS.has(kind)
        ? chatsForAudience(scope, open, ChatAudience.Owners)
        : open;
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

export async function chatsForAudience(
    scope: MedusaContainer,
    chats: readonly OpenChat[],
    audience: ChatAudience,
): Promise<readonly OpenChat[]> {
    switch (audience) {
        case ChatAudience.Everyone: {
            return chats;
        }
        case ChatAudience.Groups: {
            return chats.filter(({ chat_id }) =>
                chat_id.startsWith(GROUP_CHAT_PREFIX),
            );
        }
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
        about: peopleIn(values),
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

async function chatsOfAlert(
    scope: MedusaContainer,
    alert: Alert,
): Promise<readonly OpenChat[]> {
    const { kind, settings } = alert;
    if (ON_THE_CARD.has(kind) || !settings.chatAlerts[kind]) {
        return [];
    }
    return chatsForAudience(
        scope,
        await readChats(scope, alert),
        CHAT_MESSAGES.find(kind).audience,
    );
}

function chatMessages(alert: Alert, chats: readonly OpenChat[]): NewMessage[] {
    const { key, kind, now, shop, subject, values } = alert;
    if (chats.length === 0) {
        return [];
    }
    const checked = CHAT_MESSAGES.find(kind).values.parse(values);
    return chats.map(({ id }) =>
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
        key: alertKey(kind, subject),
        now: new Date(),
        settings,
        shop,
        values: ALERT_VALUES[kind].parse({ ...input.values, alert: kind }),
    };
    const chats = await chatsOfAlert(scope, alert);
    return [
        dashboardMessage(alert),
        ...chatMessages(alert, chats),
        ...mailboxMessages(alert, chats),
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

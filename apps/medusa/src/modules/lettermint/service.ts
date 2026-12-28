import type {
    ProviderSendNotificationDTO,
    ProviderSendNotificationResultsDTO,
} from '@medusajs/framework/types';
import { AbstractNotificationProviderService } from '@medusajs/framework/utils';
import { MailRoute } from '@minomarkt/emails/lib/sender';
import {
    mayLeave,
    OutsideService,
    readMode,
    ShopMode,
} from '@minomarkt/shared/mode';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { type EmailMessage, Lettermint, NotFoundError } from 'lettermint';
import { z } from 'zod';

import { keepMessage } from '~/lib/kept-message';
import {
    faultNamed,
    keyOfTurn,
    KEYS_PER_MESSAGE,
    readSendFault,
    requireKey,
    requireLeave,
    SendDetails,
    SendFaultName,
    throwSendFault,
} from '~/lib/sending';

import { KeyConflict, mailFault, readKeyConflict } from './errors';

const LONGEST_ANSWER_MS = 10_000;
const MESSAGE_TAG = 'message';
const OWN_CHOICE = 'unsubscribe';
const REMOVED = 'removed';

const KEY_FAULTS: ReadonlySet<SendFaultName> = new Set([
    SendFaultName.KeyMissing,
    SendFaultName.KeyRefused,
]);

const Picture = z.object({
    content: z.base64(),
    content_id: z.string().min(1),
    content_type: z.string().min(1),
    filename: z.string().min(1),
});

export type Picture = z.infer<typeof Picture>;

export const MailContent = z.object({
    attachments: z.array(Picture).optional(),
    headers: z.record(z.string(), z.string()),
    html: z.string().min(1),
    replyTo: z.string().min(1),
    subject: z.string().min(1),
    text: z.string().min(1),
});

export type MailContent = z.infer<typeof MailContent>;

export const MailDetails = SendDetails.extend({ route: z.enum(MailRoute) });

export type MailDetails = z.infer<typeof MailDetails>;

const MailNotification = z.object({
    content: MailContent,
    from: z.string().min(1),
    provider_data: MailDetails,
    template: z.string().min(1),
    to: z.string().min(1),
});

type MailNotification = z.infer<typeof MailNotification>;

export const ReleaseResult = {
    HeldBack: 'held_back',
    InReview: 'in_review',
    Released: 'released',
} as const;

export type ReleaseResult = (typeof ReleaseResult)[keyof typeof ReleaseResult];

function mailOf({
    content,
    from,
    provider_data: { message, route },
    template,
    to,
}: MailNotification): EmailMessage {
    return {
        ...(content.attachments && { attachments: content.attachments }),
        from,
        headers: content.headers,
        html: content.html,
        reply_to: [content.replyTo],
        route,
        settings: { track_clicks: false, track_opens: false },
        subject: content.subject,
        tags: [
            { name: 'kind', value: template },
            { name: MESSAGE_TAG, value: message },
        ],
        text: content.text,
        to: [to],
    };
}

function withOwnPictures({ attachments = [], html }: MailContent): string {
    return attachments.reduce(
        (shown, { content, content_id: id, content_type: type }) =>
            shown.replaceAll(
                `cid:${id}`,
                () => `data:${type};base64,${content}`,
            ),
        html,
    );
}

function openProject(sendingToken: string): Lettermint {
    try {
        return new Lettermint({ sendingToken, timeout: LONGEST_ANSWER_MS });
    } catch (error) {
        return throwSendFault(mailFault(error));
    }
}

async function openTeam(): Promise<Lettermint> {
    const teamToken = await requireKey(SettingGroup.Keys, 'lettermintTeamKey');
    return new Lettermint({ teamToken, timeout: LONGEST_ANSWER_MS });
}

async function findSent(message: string): Promise<string | null> {
    try {
        const team = await openTeam();
        const { data } = await team.messages.list({
            filter: { tags: [{ name: MESSAGE_TAG, value: message }] },
        });
        const sent = data.find(({ tags }) =>
            tags.some(
                ({ name, value }) => name === MESSAGE_TAG && value === message,
            ),
        );
        return sent?.id ?? null;
    } catch (error) {
        const fault = readSendFault(error) ?? mailFault(error);
        return throwSendFault(
            faultNamed(
                KEY_FAULTS.has(fault.name)
                    ? fault.name
                    : SendFaultName.NoAnswer,
            ),
        );
    }
}

async function sendMail(
    client: Lettermint,
    mail: EmailMessage,
    { key, message }: MailDetails,
): Promise<string> {
    for (let turn = 1; turn <= KEYS_PER_MESSAGE; turn += 1) {
        try {
            const sent = await client.emails.send(mail, {
                idempotencyKey: keyOfTurn(key, turn),
            });
            return sent.message_id;
        } catch (error) {
            const conflict = readKeyConflict(error);
            if (conflict === null) {
                throwSendFault(mailFault(error));
            }
            const found = await findSent(message);
            if (found !== null) {
                return found;
            }
            if (conflict === KeyConflict.StillRunning) {
                throwSendFault(faultNamed(SendFaultName.Busy));
            }
        }
    }
    return throwSendFault(faultNamed(SendFaultName.NoAnswer));
}

export class LettermintService extends AbstractNotificationProviderService {
    static override identifier = 'lettermint';

    override async send(
        notification: ProviderSendNotificationDTO,
    ): Promise<ProviderSendNotificationResultsDTO> {
        const parsed = MailNotification.parse(notification);
        const { content, provider_data: details, template, to } = parsed;
        if (readMode() === ShopMode.Local) {
            await keepMessage(details.message, {
                buttons: [],
                channel: MessageChannel.Email,
                html: withOwnPictures(content),
                kind: template,
                receiver: to,
                subject: content.subject,
                text: content.text,
            });
            return {};
        }
        requireLeave(OutsideService.Mail, to);
        const sendingToken = await requireKey(
            SettingGroup.Keys,
            'lettermintKey',
        );
        const client = openProject(sendingToken);
        return { id: await sendMail(client, mailOf(parsed), details) };
    }
}

async function removeBlock(team: Lettermint, id: string): Promise<boolean> {
    try {
        const { status } = await team.suppressions.delete(id);
        return status === REMOVED;
    } catch (error) {
        if (error instanceof NotFoundError) {
            return true;
        }
        throw error;
    }
}

async function removeBlocks(
    team: Lettermint,
    address: string,
): Promise<ReleaseResult> {
    const wanted = address.toLowerCase();
    const blocks: string[] = [];
    for await (const block of team.suppressions.iterate({
        filter: { value: address },
    })) {
        if (
            block.value.toLowerCase() === wanted &&
            block.reason !== OWN_CHOICE
        ) {
            blocks.push(block.id);
        }
    }
    let result: ReleaseResult = ReleaseResult.Released;
    for (const id of blocks) {
        if (!(await removeBlock(team, id))) {
            result = ReleaseResult.InReview;
        }
    }
    return result;
}

export async function releaseAtLettermint(
    address: string,
): Promise<ReleaseResult> {
    if (!mayLeave(OutsideService.Mail, address)) {
        return ReleaseResult.HeldBack;
    }
    try {
        return await removeBlocks(await openTeam(), address);
    } catch (error) {
        return throwSendFault(readSendFault(error) ?? mailFault(error));
    }
}

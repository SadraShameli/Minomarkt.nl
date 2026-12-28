import { mayLeave, type OutsideService } from '@minomarkt/shared/mode';
import type { SettingKey } from '@minomarkt/shared/settings/groups';
import { z } from 'zod';

import { readKey } from '~/modules/system/settings/read';
import type { KeyGroup } from '~/modules/system/settings/row';

const PREFIX = 'send-fault:';
const WRITTEN_FAULT = /send-fault:(\{[^{}]*\})/;

export const KEYS_PER_MESSAGE = 6;

export const SendFaultName = {
    Busy: 'busy',
    HeldBack: 'held_back',
    KeyMissing: 'key_missing',
    KeyRefused: 'key_refused',
    KeyReused: 'key_reused',
    MailsRefused: 'mails_refused',
    NoAnswer: 'no_answer',
    NoCredit: 'no_credit',
    ReceiverBlocked: 'receiver_blocked',
    ReceiverWrong: 'receiver_wrong',
    Rejected: 'rejected',
    TooMany: 'too_many',
} as const;

export type SendFaultName = (typeof SendFaultName)[keyof typeof SendFaultName];

interface Meaning {
    readonly isFinal: boolean;
    readonly mayBeSent: boolean;
}

const MEANINGS: Readonly<Record<SendFaultName, Meaning>> = {
    [SendFaultName.Busy]: { isFinal: false, mayBeSent: true },
    [SendFaultName.HeldBack]: { isFinal: true, mayBeSent: false },
    [SendFaultName.KeyMissing]: { isFinal: false, mayBeSent: false },
    [SendFaultName.KeyRefused]: { isFinal: false, mayBeSent: false },
    [SendFaultName.KeyReused]: { isFinal: true, mayBeSent: true },
    [SendFaultName.MailsRefused]: { isFinal: false, mayBeSent: false },
    [SendFaultName.NoAnswer]: { isFinal: false, mayBeSent: true },
    [SendFaultName.NoCredit]: { isFinal: false, mayBeSent: false },
    [SendFaultName.ReceiverBlocked]: { isFinal: true, mayBeSent: false },
    [SendFaultName.ReceiverWrong]: { isFinal: true, mayBeSent: false },
    [SendFaultName.Rejected]: { isFinal: true, mayBeSent: false },
    [SendFaultName.TooMany]: { isFinal: false, mayBeSent: false },
};

const WrittenFault = z.object({
    name: z.enum(SendFaultName),
    status: z.number().int().nullable(),
    waitSeconds: z.number().nonnegative().nullable(),
});

export type WrittenFault = z.infer<typeof WrittenFault>;

export type SendFault = Meaning & WrittenFault;

const WithMessage = z.object({ message: z.string() });

export const SendDetails = z.object({
    key: z.string().min(1).max(250),
    message: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
});

export function faultNamed(
    name: SendFaultName,
    {
        status = null,
        waitSeconds = null,
    }: Partial<Omit<WrittenFault, 'name'>> = {},
): WrittenFault {
    return { name, status, waitSeconds };
}

export function throwSendFault(fault: WrittenFault): never {
    throw new Error(`${PREFIX}${JSON.stringify(fault)}`);
}

export function readSendFault(error: unknown): SendFault | null {
    const thrown = WithMessage.safeParse(error);
    const written = thrown.success
        ? WRITTEN_FAULT.exec(thrown.data.message)?.[1]
        : undefined;
    if (written === undefined) {
        return null;
    }
    const fault = WrittenFault.parse(JSON.parse(written));
    return { ...fault, ...MEANINGS[fault.name] };
}

export function keyOfTurn(key: string, turn: number): string {
    return turn === 1 ? key : `${key}#${turn}`;
}

export function requireLeave(service: OutsideService, receiver: string): void {
    if (!mayLeave(service, receiver)) {
        throwSendFault(faultNamed(SendFaultName.HeldBack));
    }
}

export async function requireKey<Group extends KeyGroup>(
    group: Group,
    name: SettingKey<Group>,
): Promise<string> {
    const answer = await readKey(group, name);
    return answer.ok
        ? answer.value
        : throwSendFault(faultNamed(SendFaultName.KeyMissing));
}

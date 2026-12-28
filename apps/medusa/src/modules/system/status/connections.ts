import type { MedusaContainer } from '@medusajs/framework/types';
import { TEST_KEY_PREFIX } from '@minomarkt/shared/mode';
import type { SettingKey } from '@minomarkt/shared/settings/groups';
import type { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import {
    MessageChannel as Channel,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import {
    OutsideCopyService,
    SettingGroup,
} from '@minomarkt/shared/values/staff-actions';

import { readEnvironment } from '~/environment';
import { connectionState } from '~/lib/google/connection';
import type { GoogleConnectionState } from '~/lib/google/permissions';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { readKey, readSettings } from '~/modules/system/settings/read';
import { KeyFault, type KeyGroup } from '~/modules/system/settings/row';
import {
    askAlgoliaSearchKey,
    askBird,
    askBrevoKey,
    askLettermintKey,
    askPostcode,
    ServiceAnswer,
} from '~/workflows/settings/ask-service';

import { inTime } from './part';

export const Service = {
    Algolia: 'algolia',
    Bird: 'bird',
    Brevo: 'brevo',
    Google: 'google',
    Lettermint: 'lettermint',
    Mollie: 'mollie',
    Postcode: 'postcode',
    Sentry: 'sentry',
} as const;

export type Service = (typeof Service)[keyof typeof Service];

export const KeyHealth = { ...KeyFault, Set: 'set' } as const;

export type KeyHealth = (typeof KeyHealth)[keyof typeof KeyHealth];

export interface ServiceStatus {
    readonly answer: ServiceAnswer | null;
    readonly isOn: boolean;
    readonly isTest: boolean;
    readonly key: KeyHealth;
    readonly lastError: string | null;
    readonly lastGoodAt: string | null;
    readonly service: Service;
    readonly waiting: number;
}

export interface ConnectionsStatus {
    readonly google: GoogleConnectionState;
    readonly services: readonly ServiceStatus[];
}

type Traffic = Pick<ServiceStatus, 'lastError' | 'lastGoodAt' | 'waiting'>;

interface Known {
    readonly key: KeyHealth;
    readonly value: string;
}

const NO_TRAFFIC: Traffic = { lastError: null, lastGoodAt: null, waiting: 0 };

async function lookAtKey<Group extends KeyGroup>(
    group: Group,
    name: SettingKey<Group>,
): Promise<Known> {
    const answer = await readKey(group, name);
    return answer.ok
        ? { key: KeyHealth.Set, value: answer.value }
        : { key: answer.reason, value: '' };
}

async function askIfSet(
    { key }: Pick<Known, 'key'>,
    question: () => Promise<ServiceAnswer>,
): Promise<ServiceAnswer | null> {
    return key === KeyHealth.Set
        ? inTime(question(), ServiceAnswer.Unknown)
        : null;
}

function momentOrNull(moment: Date | null | undefined): string | null {
    return moment ? new Date(moment).toISOString() : null;
}

async function readCopies(
    system: SystemService,
    services: OutsideCopyService[],
): Promise<Traffic> {
    const [[sent], [failing], [, waiting]] = await Promise.all([
        system.listOutsideCopies(
            { sent_at: { $ne: null }, service: services },
            { order: { sent_at: 'DESC' }, take: 1 },
        ),
        system.listOutsideCopies(
            { failing_since: { $ne: null }, service: services },
            { order: { updated_at: 'DESC' }, take: 1 },
        ),
        system.listAndCountOutsideCopies(
            { next_attempt_at: { $ne: null }, service: services },
            { select: ['id'], take: 1 },
        ),
    ]);
    return {
        lastError: failing?.error ?? null,
        lastGoodAt: momentOrNull(sent?.sent_at),
        waiting,
    };
}

async function readSending(
    system: SystemService,
    channel: MessageChannel,
): Promise<Traffic> {
    const [[sent], [failed], [, waiting]] = await Promise.all([
        system.listMessages(
            { channel, state: MessageState.Sent },
            { order: { sent_at: 'DESC' }, take: 1 },
        ),
        system.listMessages(
            { channel, last_error: { $ne: null } },
            { order: { updated_at: 'DESC' }, take: 1 },
        ),
        system.listAndCountMessages(
            { channel, state: MessageState.Open },
            { select: ['id'], take: 1 },
        ),
    ]);
    return {
        lastError: failed?.last_error ?? null,
        lastGoodAt: momentOrNull(sent?.sent_at),
        waiting,
    };
}

async function lookAt(
    about: Pick<ServiceStatus, 'isOn' | 'key' | 'service'>,
    traffic: Promise<Traffic> | Traffic,
    answer: Promise<ServiceAnswer | null> | null = null,
): Promise<ServiceStatus> {
    const [lately, given] = await Promise.all([traffic, answer]);
    return { ...about, ...lately, answer: given, isTest: false };
}

export async function readConnections(
    scope: MedusaContainer,
): Promise<ConnectionsStatus> {
    const system = scope.resolve<SystemService>(SYSTEM_MODULE);
    const fresh = { fresh: true };
    const [
        keys,
        newsletter,
        search,
        google,
        mollie,
        lettermint,
        bird,
        postcode,
        secret,
        brevo,
        algolia,
        connection,
    ] = await Promise.all([
        readSettings(SettingGroup.Keys, fresh),
        readSettings(SettingGroup.Newsletter, fresh),
        readSettings(SettingGroup.Search, fresh),
        readSettings(SettingGroup.Google, fresh),
        lookAtKey(SettingGroup.Keys, 'mollieKey'),
        lookAtKey(SettingGroup.Keys, 'lettermintKey'),
        lookAtKey(SettingGroup.Keys, 'birdKey'),
        lookAtKey(SettingGroup.Keys, 'postcodeKey'),
        lookAtKey(SettingGroup.Keys, 'postcodeSecret'),
        lookAtKey(SettingGroup.Newsletter, 'brevoKey'),
        lookAtKey(SettingGroup.Search, 'writeKey'),
        connectionState(),
    ]);
    const addressKey = postcode.key === KeyHealth.Set ? secret : postcode;
    const hasSearchKey = search.appId !== '' && search.searchKey !== '';
    const sentryKey = readEnvironment().SENTRY_DSN
        ? KeyHealth.Set
        : KeyHealth.Missing;
    const base = { answer: null, isOn: true, isTest: false, ...NO_TRAFFIC };
    const asked = await Promise.all([
        lookAt(
            { isOn: true, key: lettermint.key, service: Service.Lettermint },
            readSending(system, Channel.Email),
            askIfSet(lettermint, () => askLettermintKey(lettermint.value)),
        ),
        lookAt(
            {
                isOn: keys.smsEnabled && bird.key !== KeyHealth.Missing,
                key: bird.key,
                service: Service.Bird,
            },
            readSending(system, Channel.Sms),
            askIfSet(bird, () => askBird(bird.value)),
        ),
        lookAt(
            {
                isOn: newsletter.enabled,
                key: brevo.key,
                service: Service.Brevo,
            },
            readCopies(system, [OutsideCopyService.Brevo]),
            askIfSet(brevo, () => askBrevoKey(brevo.value)),
        ),
        lookAt(
            {
                isOn: search.enabled,
                key: hasSearchKey ? algolia.key : KeyHealth.Missing,
                service: Service.Algolia,
            },
            readCopies(system, [
                OutsideCopyService.Algolia,
                OutsideCopyService.AlgoliaOrders,
            ]),
            hasSearchKey
                ? inTime(
                      askAlgoliaSearchKey(search.appId, search.searchKey),
                      ServiceAnswer.Unknown,
                  )
                : null,
        ),
        lookAt(
            {
                isOn: google.menuEnabled,
                key: connection.hasClient ? KeyHealth.Set : KeyHealth.Missing,
                service: Service.Google,
            },
            readCopies(system, [
                OutsideCopyService.BusinessProfile,
                OutsideCopyService.GoogleAnalytics,
                OutsideCopyService.Merchant,
            ]),
        ),
        lookAt(
            {
                isOn: addressKey.key !== KeyHealth.Missing,
                key: addressKey.key,
                service: Service.Postcode,
            },
            NO_TRAFFIC,
            askIfSet(addressKey, () =>
                askPostcode(postcode.value, secret.value),
            ),
        ),
    ]);
    const services: readonly ServiceStatus[] = [
        {
            ...base,
            isTest: mollie.value.startsWith(TEST_KEY_PREFIX),
            key: mollie.key,
            service: Service.Mollie,
        },
        ...asked,
        {
            ...base,
            isOn: sentryKey === KeyHealth.Set,
            key: sentryKey,
            service: Service.Sentry,
        },
    ];
    return { google: connection, services };
}

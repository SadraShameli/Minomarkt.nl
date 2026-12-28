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

export async function readConnections(
    scope: MedusaContainer,
): Promise<ConnectionsStatus> {
    const system = scope.resolve<SystemService>(SYSTEM_MODULE);
    const fresh = { fresh: true };
    const [keys, newsletter, search, google] = await Promise.all([
        readSettings(SettingGroup.Keys, fresh),
        readSettings(SettingGroup.Newsletter, fresh),
        readSettings(SettingGroup.Search, fresh),
        readSettings(SettingGroup.Google, fresh),
    ]);
    const [mollie, lettermint, bird, postcode, secret, brevo, algolia] =
        await Promise.all([
            lookAtKey(SettingGroup.Keys, 'mollieKey'),
            lookAtKey(SettingGroup.Keys, 'lettermintKey'),
            lookAtKey(SettingGroup.Keys, 'birdKey'),
            lookAtKey(SettingGroup.Keys, 'postcodeKey'),
            lookAtKey(SettingGroup.Keys, 'postcodeSecret'),
            lookAtKey(SettingGroup.Newsletter, 'brevoKey'),
            lookAtKey(SettingGroup.Search, 'writeKey'),
        ]);
    const connection = await connectionState();
    const addressKey = postcode.key === KeyHealth.Set ? secret : postcode;
    const hasSearchKey = search.appId !== '' && search.searchKey !== '';
    const sentryKey = readEnvironment().SENTRY_DSN
        ? KeyHealth.Set
        : KeyHealth.Missing;
    const base = { answer: null, isOn: true, isTest: false, ...NO_TRAFFIC };
    const looks: readonly (() => Promise<ServiceStatus>)[] = [
        async () => ({
            ...base,
            ...(await readSending(system, Channel.Email)),
            answer: await askIfSet(lettermint, () =>
                askLettermintKey(lettermint.value),
            ),
            key: lettermint.key,
            service: Service.Lettermint,
        }),
        async () => ({
            ...base,
            ...(await readSending(system, Channel.Sms)),
            answer: await askIfSet(bird, () => askBird(bird.value)),
            isOn: keys.smsEnabled && bird.key !== KeyHealth.Missing,
            key: bird.key,
            service: Service.Bird,
        }),
        async () => ({
            ...base,
            ...(await readCopies(system, [OutsideCopyService.Brevo])),
            answer: await askIfSet(brevo, () => askBrevoKey(brevo.value)),
            isOn: newsletter.enabled,
            key: brevo.key,
            service: Service.Brevo,
        }),
        async () => ({
            ...base,
            ...(await readCopies(system, [
                OutsideCopyService.Algolia,
                OutsideCopyService.AlgoliaOrders,
            ])),
            answer: hasSearchKey
                ? await inTime(
                      askAlgoliaSearchKey(search.appId, search.searchKey),
                      ServiceAnswer.Unknown,
                  )
                : null,
            isOn: search.enabled,
            key: hasSearchKey ? algolia.key : KeyHealth.Missing,
            service: Service.Algolia,
        }),
        async () => ({
            ...base,
            ...(await readCopies(system, [
                OutsideCopyService.BusinessProfile,
                OutsideCopyService.GoogleAnalytics,
                OutsideCopyService.Merchant,
            ])),
            isOn: google.menuEnabled,
            key: connection.hasClient ? KeyHealth.Set : KeyHealth.Missing,
            service: Service.Google,
        }),
        async () => ({
            ...base,
            answer: await askIfSet(addressKey, () =>
                askPostcode(postcode.value, secret.value),
            ),
            isOn: addressKey.key !== KeyHealth.Missing,
            key: addressKey.key,
            service: Service.Postcode,
        }),
    ];
    const asked = await Promise.all(looks.map((look) => look()));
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

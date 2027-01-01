import type { MedusaContainer } from '@medusajs/framework/types';
import { forNobody } from '@minomarkt/observability/caller';
import { addMinutes } from '@minomarkt/shared/dates';
import { MessageState } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { subDays } from 'date-fns';

import { PermissionState } from '~/lib/google/permissions';
import { isDaily } from '~/lib/jobs/dutch-clock';
import { readSettings } from '~/modules/system/settings/read';
import {
    type MessageForStaff,
    type MessageOverview,
    readMessages,
} from '~/workflows/messages/message-overview';
import { AlertPlace } from '~/workflows/messages/raise-alert';
import { ServiceAnswer } from '~/workflows/settings/ask-service';

import {
    BotConnection,
    readTelegramStatus,
    type TelegramStatus,
} from './chats';
import {
    type ConnectionsStatus,
    KeyHealth,
    readConnections,
    Service,
} from './connections';
import { JobHealth, type JobStatus, readJobStatus } from './jobs';
import { type Part, readPart } from './part';
import { type PrinterStatus, readPrinterStatus } from './printers';

const DAYS_OF_MESSAGES = 7;
const KEEP_MS = 30_000;

const Concern = {
    BotDisconnected: 'bot_disconnected',
    CompanyNameMissing: 'company_name_missing',
    GooglePermission: 'google_permission',
    JobFailed: 'job_failed',
    JobLate: 'job_late',
    JobsStopped: 'jobs_stopped',
    KeyMissing: 'key_missing',
    KeyRefused: 'key_refused',
    KeyUnreadable: 'key_unreadable',
    MessagesFailed: 'messages_failed',
    PrinterSilent: 'printer_silent',
    PrintsUncertain: 'prints_uncertain',
    QuotaUsed: 'quota_used',
    VatMissing: 'vat_missing',
} as const;

type Concern = (typeof Concern)[keyof typeof Concern];

export interface Attention {
    readonly concern: Concern;
    readonly subject: string | null;
}

export interface MessagesStatus {
    readonly alerts: readonly MessageForStaff[];
    readonly counts: MessageOverview['counts'];
    readonly failed: readonly MessageForStaff[];
}

export interface ShopHealth {
    readonly attention: readonly Attention[];
    readonly connections: Part<ConnectionsStatus>;
    readonly isStopped: boolean;
    readonly jobs: Part<readonly JobStatus[]>;
    readonly messages: Part<MessagesStatus>;
    readonly printers: Part<readonly PrinterStatus[]>;
    readonly readAt: string;
    readonly telegram: Part<TelegramStatus>;
}

function lastDays() {
    const now = new Date();
    return {
        from: subDays(now, DAYS_OF_MESSAGES),
        until: addMinutes(now, 1),
    };
}

export async function readFailedMessages(
    scope: MedusaContainer,
): Promise<readonly MessageForStaff[]> {
    const { messages } = await readMessages(
        scope,
        MessageState.Failed,
        lastDays(),
    );
    return messages;
}

async function readMessagesStatus(
    scope: MedusaContainer,
): Promise<MessagesStatus> {
    const period = lastDays();
    const [failed, alerts] = await Promise.all([
        readMessages(scope, MessageState.Failed, period),
        readMessages(scope, MessageState.Sent, period, {
            place: AlertPlace.Dashboard,
        }),
    ]);
    return {
        alerts: alerts.messages,
        counts: failed.counts,
        failed: failed.messages,
    };
}

function about(concern: Concern, subject: string | null = null): Attention {
    return { concern, subject };
}

function jobsToTell(jobs: readonly JobStatus[]): Attention[] {
    return jobs.flatMap(({ health, name, times }) => {
        switch (health) {
            case JobHealth.Failed: {
                return [about(Concern.JobFailed, name)];
            }
            case JobHealth.Late: {
                return [about(Concern.JobLate, name)];
            }
            case JobHealth.Never: {
                return isDaily(times) ? [] : [about(Concern.JobLate, name)];
            }
            case JobHealth.Good:
            case JobHealth.Stopped: {
                return [];
            }
        }
    });
}

function connectionsToTell({
    google,
    services,
}: ConnectionsStatus): Attention[] {
    const keys = services
        .filter(({ isOn }) => isOn)
        .flatMap(({ answer, key, service }) => {
            if (key === KeyHealth.Unreadable) {
                return [about(Concern.KeyUnreadable, service)];
            }
            if (key === KeyHealth.Missing) {
                return [about(Concern.KeyMissing, service)];
            }
            if (answer === ServiceAnswer.OverQuota) {
                return [about(Concern.QuotaUsed, service)];
            }
            return answer === ServiceAnswer.Refused
                ? [about(Concern.KeyRefused, service)]
                : [];
        });
    const hasClient = services.some(
        ({ key, service }) =>
            service === Service.Google && key === KeyHealth.Set,
    );
    const permissions = hasClient
        ? Object.entries(google.permissions)
              .filter(([, state]) => state !== PermissionState.Works)
              .map(([name]) => about(Concern.GooglePermission, name))
        : [];
    return [...keys, ...permissions];
}

function telling<Content>(
    part: Part<Content>,
    tell: (content: Content) => Attention[],
): Attention[] {
    return part.isRead ? tell(part.content) : [];
}

async function collect(scope: MedusaContainer): Promise<ShopHealth> {
    const fresh = { fresh: true };
    const [{ jobsStopped: isStopped }, company] = await Promise.all([
        readSettings(SettingGroup.Running, fresh),
        readSettings(SettingGroup.Company, fresh),
    ]);
    const [jobs, messages, telegram, printers, connections] = await Promise.all(
        [
            readPart(() => readJobStatus(scope, isStopped)),
            readPart(() => readMessagesStatus(scope)),
            readPart(() => readTelegramStatus(scope)),
            readPart(() => readPrinterStatus(scope)),
            readPart(() => readConnections(scope)),
        ],
    );
    return {
        attention: [
            ...(isStopped ? [about(Concern.JobsStopped)] : []),
            ...telling(printers, (stations) =>
                stations.flatMap(({ isOnline, name, uncertain }) => [
                    ...(isOnline ? [] : [about(Concern.PrinterSilent, name)]),
                    ...(uncertain > 0
                        ? [about(Concern.PrintsUncertain, name)]
                        : []),
                ]),
            ),
            ...telling(telegram, ({ bots }) =>
                bots
                    .filter(
                        ({ connection }) =>
                            connection === BotConnection.Disconnected ||
                            connection === BotConnection.NoKey,
                    )
                    .map(({ id }) => about(Concern.BotDisconnected, id)),
            ),
            ...telling(connections, connectionsToTell),
            ...telling(jobs, jobsToTell),
            ...telling(messages, ({ failed }) =>
                failed.length > 0
                    ? [about(Concern.MessagesFailed, String(failed.length))]
                    : [],
            ),
            ...(company.vat === '' ? [about(Concern.VatMissing)] : []),
            ...(company.legalName === ''
                ? [about(Concern.CompanyNameMissing)]
                : []),
        ],
        connections,
        isStopped,
        jobs,
        messages,
        printers,
        readAt: new Date().toISOString(),
        telegram,
    };
}

let kept: {
    readonly status: Promise<ShopHealth>;
    readonly until: number;
} | null = null;

export function forgetStatus(): void {
    kept = null;
}

export function readStatus(scope: MedusaContainer): Promise<ShopHealth> {
    if (kept === null || kept.until <= Date.now()) {
        const status = forNobody(() => collect(scope));
        kept = { status, until: Date.now() + KEEP_MS };
        status.catch(forgetStatus);
    }
    return kept.status;
}

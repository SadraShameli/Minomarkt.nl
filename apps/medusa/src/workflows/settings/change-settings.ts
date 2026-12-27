import type { MedusaContainer } from '@medusajs/framework/types';
import { captureError } from '@minomarkt/observability/logger';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel } from '@minomarkt/shared/values/people';
import {
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readProblem, throwProblem } from '~/lib/problem';
import {
    askConfirmation,
    useConfirmation,
} from '~/modules/staff/access/confirm';
import { logFault } from '~/modules/staff/access/log-fault';
import { SettingOutcome } from '~/modules/system/service';
import {
    checkContent,
    checkKeys,
    encryptKeys,
    Fields,
    filledContent,
    KeyTexts,
} from '~/modules/system/settings/change';
import { changeMailbox } from '~/workflows/shop-mailbox/change-mailbox';

import { afterSettings } from './after-settings';
import { checkSettings } from './check-settings';
import { readSettingRow } from './read/owner-settings';
import { saveSettings } from './save-settings';

const Confirmed = z.strictObject({ confirmation: z.string().min(1) });

export const SaveSettingsBody = z.union([
    Confirmed,
    z.strictObject({
        content: Fields,
        keys: KeyTexts.default({}),
        version: Id.nullable(),
    }),
]);

export type SaveSettingsBody = z.infer<typeof SaveSettingsBody>;

const PreparedChange = z.object({
    content: Fields,
    encryptedKeys: KeyTexts,
    group: z.enum(SettingGroup),
    mailbox: z.string().nullable(),
    version: Id.nullable(),
});

type PreparedChange = z.infer<typeof PreparedChange>;

export interface SettingsAnswer {
    readonly isFollowedUp: boolean;
    readonly version: string | null;
}

function wantedMailbox(
    group: SettingGroup,
    stored: Fields,
    wanted: Fields,
): string | null {
    const mailbox = wanted.shopMailbox;
    return group === SettingGroup.Messages &&
        typeof mailbox === 'string' &&
        mailbox !== (stored.shopMailbox ?? '')
        ? mailbox
        : null;
}

async function followUp(
    group: SettingGroup,
    works: readonly (() => Promise<unknown>)[],
): Promise<boolean> {
    const results = await Promise.allSettled(works.map((work) => work()));
    const faults = results.flatMap((result): unknown[] =>
        result.status === 'rejected' ? [result.reason] : [],
    );
    for (const fault of faults) {
        if (readProblem(fault) !== null) {
            continue;
        }
        captureError(
            new Error(`The work after saving the settings ${group} failed`, {
                cause: fault,
            }),
            { tag: 'settings' },
        );
    }
    return faults.length === 0;
}

async function carryOut(
    scope: MedusaContainer,
    person: StaffPerson,
    change: PreparedChange,
): Promise<SettingsAnswer> {
    const { content, encryptedKeys, group, mailbox, version } = change;
    const { result } = await logFault(
        scope,
        { channel: Channel.Dashboard, person },
        { action: StaffAction.SettingsChange, subject: group },
        () =>
            saveSettings(scope).run({
                input: {
                    channel: Channel.Dashboard,
                    content,
                    encryptedKeys,
                    group,
                    person,
                    version,
                },
            }),
    );
    const works: (() => Promise<unknown>)[] = [];
    if (mailbox !== null) {
        works.push(() =>
            changeMailbox(scope).run({ input: { address: mailbox, person } }),
        );
    }
    if (result.outcome === SettingOutcome.Saved) {
        const { after, before, fields, version: saved } = result;
        works.push(() =>
            afterSettings(scope).run({
                input: {
                    after,
                    before,
                    fields,
                    group,
                    person,
                    version: saved,
                },
            }),
        );
    }
    return {
        isFollowedUp: await followUp(group, works),
        version: result.version,
    };
}

async function carryOutConfirmed(
    scope: MedusaContainer,
    person: StaffPerson,
    code: string,
    group: SettingGroup,
): Promise<SettingsAnswer> {
    const change = PreparedChange.parse(
        await useConfirmation(scope, person, code, {
            action: StaffAction.SettingsChange,
            channel: Channel.Dashboard,
        }),
    );
    return change.group === group
        ? carryOut(scope, person, change)
        : throwProblem(ProblemCode.NotFound, {});
}

export async function startSaving(
    scope: MedusaContainer,
    person: StaffPerson,
    group: SettingGroup,
    body: SaveSettingsBody,
): Promise<SettingsAnswer> {
    if ('confirmation' in body) {
        return carryOutConfirmed(scope, person, body.confirmation, group);
    }
    const stored = (await readSettingRow(scope, group))?.content ?? {};
    const wanted = checkContent(group, { ...stored, ...body.content });
    const keys = checkKeys(group, body.keys);
    const change: PreparedChange = {
        content: Object.fromEntries(
            Object.entries(wanted).filter(([field]) =>
                Object.hasOwn(body.content, field),
            ),
        ),
        encryptedKeys: encryptKeys(keys),
        group,
        mailbox: wantedMailbox(group, stored, wanted),
        version: body.version,
    };
    const warnings = await checkSettings(scope, {
        content: filledContent(group, wanted),
        group,
        keys,
    });
    return warnings.length > 0
        ? askConfirmation(
              scope,
              person,
              StaffAction.SettingsChange,
              change,
              warnings,
              { subject: group },
          )
        : carryOut(scope, person, change);
}

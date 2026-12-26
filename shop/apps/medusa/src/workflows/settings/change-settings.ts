import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readProblem, throwProblem } from '../../lib/problem.ts';
import {
    askConfirmation,
    useConfirmation,
} from '../../modules/staff/access/confirm.ts';
import {
    actorOf,
    writeLog,
    writeRefused,
} from '../../modules/staff/access/log.ts';
import { SettingOutcome } from '../../modules/system/service.ts';
import {
    checkContent,
    checkKeys,
    encryptKeys,
    Fields,
    filledContent,
    KeyTexts,
    putBack,
} from '../../modules/system/settings/change.ts';
import { changeMailbox } from '../shop-mailbox/change-mailbox.ts';
import { afterSettings } from './after-settings.ts';
import { checkSettings } from './check-settings.ts';
import { readSettingRow, readVersionContent } from './read/owner-settings.ts';
import { restoreSettings } from './restore-settings.ts';
import { saveSettings, type SaveSettingsResult } from './save-settings.ts';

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

export const RestoreSettingsBody = z.union([
    Confirmed,
    z.strictObject({ version: Id.nullable() }),
]);

export type RestoreSettingsBody = z.infer<typeof RestoreSettingsBody>;

const PreparedChange = z.object({
    content: Fields,
    earlierVersion: Id.nullable(),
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

interface CheckedChange {
    readonly change: PreparedChange;
    readonly keys: KeyTexts;
    readonly wanted: Fields;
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

async function runChange(
    scope: MedusaContainer,
    person: StaffPerson,
    { content, earlierVersion, encryptedKeys, group, version }: PreparedChange,
): Promise<SaveSettingsResult> {
    const act = { channel: Channel.Dashboard, group, person, version };
    const { result } =
        earlierVersion === null
            ? await saveSettings(scope).run({
                  input: { ...act, content, encryptedKeys, isWhole: false },
              })
            : await restoreSettings(scope).run({
                  input: { ...act, earlierVersion },
              });
    return result;
}

async function writeFault(
    scope: MedusaContainer,
    person: StaffPerson,
    group: SettingGroup,
    error: unknown,
): Promise<void> {
    const problem = readProblem(error)?.code;
    const entry = {
        action: StaffAction.SettingsChange,
        channel: Channel.Dashboard,
        details: { problem },
        subject: group,
    } as const;
    if (problem !== undefined) {
        await writeRefused(scope, actorOf(person), entry);
        return;
    }
    await writeLog(scope, {
        ...entry,
        key: randomUUID(),
        person: actorOf(person),
        result: ActionResult.Failed,
    });
}

async function followUp(
    scope: MedusaContainer,
    group: SettingGroup,
    works: readonly (() => Promise<unknown>)[],
): Promise<boolean> {
    const results = await Promise.allSettled(works.map((work) => work()));
    const faults = results.flatMap((result) =>
        result.status === 'rejected' ? [result.reason] : [],
    );
    for (const fault of faults) {
        scope
            .resolve(ContainerRegistrationKeys.LOGGER)
            .error(
                `The work after saving the settings ${group} failed.`,
                fault instanceof Error ? fault : undefined,
            );
    }
    return faults.length === 0;
}

async function carryOut(
    scope: MedusaContainer,
    person: StaffPerson,
    change: PreparedChange,
): Promise<SettingsAnswer> {
    const { group, mailbox } = change;
    let result: SaveSettingsResult;
    try {
        result = await runChange(scope, person, change);
    } catch (error) {
        await writeFault(scope, person, group, error);
        throw error;
    }
    const works: (() => Promise<unknown>)[] = [];
    if (mailbox !== null) {
        works.push(() =>
            changeMailbox(scope).run({ input: { address: mailbox, person } }),
        );
    }
    if (result.outcome === SettingOutcome.Saved) {
        const { after, before, fields, version } = result;
        works.push(() =>
            afterSettings(scope).run({
                input: { after, before, fields, group, person, version },
            }),
        );
    }
    return {
        isFollowedUp: await followUp(scope, group, works),
        version: result.version,
    };
}

async function checkAndCarryOut(
    scope: MedusaContainer,
    person: StaffPerson,
    { change, keys, wanted }: CheckedChange,
): Promise<SettingsAnswer> {
    const { group } = change;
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

async function carryOutConfirmed(
    scope: MedusaContainer,
    person: StaffPerson,
    code: string,
    { earlierVersion, group }: Pick<PreparedChange, 'earlierVersion' | 'group'>,
): Promise<SettingsAnswer> {
    const change = PreparedChange.parse(
        await useConfirmation(scope, person, code, {
            action: StaffAction.SettingsChange,
            channel: Channel.Dashboard,
        }),
    );
    return change.group === group && change.earlierVersion === earlierVersion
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
        return carryOutConfirmed(scope, person, body.confirmation, {
            earlierVersion: null,
            group,
        });
    }
    const stored = (await readSettingRow(scope, group))?.content ?? {};
    const wanted = checkContent(group, { ...stored, ...body.content });
    const keys = checkKeys(group, body.keys);
    return checkAndCarryOut(scope, person, {
        change: {
            content: Object.fromEntries(
                Object.entries(wanted).filter(([field]) =>
                    Object.hasOwn(body.content, field),
                ),
            ),
            earlierVersion: null,
            encryptedKeys: encryptKeys(keys),
            group,
            mailbox: wantedMailbox(group, stored, wanted),
            version: body.version,
        },
        keys,
        wanted,
    });
}

export async function startRestoring(
    scope: MedusaContainer,
    person: StaffPerson,
    group: SettingGroup,
    earlierVersion: string,
    body: RestoreSettingsBody,
): Promise<SettingsAnswer> {
    if ('confirmation' in body) {
        return carryOutConfirmed(scope, person, body.confirmation, {
            earlierVersion,
            group,
        });
    }
    const [row, earlier] = await Promise.all([
        readSettingRow(scope, group),
        readVersionContent(scope, group, earlierVersion),
    ]);
    return checkAndCarryOut(scope, person, {
        change: {
            content: {},
            earlierVersion,
            encryptedKeys: {},
            group,
            mailbox: null,
            version: body.version,
        },
        keys: {},
        wanted: checkContent(
            group,
            putBack(group, row?.content ?? {}, earlier),
        ),
    });
}

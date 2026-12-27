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

import { readProblem, throwProblem } from '~/lib/problem';
import {
    askConfirmation,
    useConfirmation,
} from '~/modules/staff/access/confirm';
import { actorOf, writeLog, writeRefused } from '~/modules/staff/access/log';
import { SettingOutcome } from '~/modules/system/service';
import {
    checkContent,
    checkKeys,
    encryptKeys,
    Fields,
    filledContent,
    KeyTexts,
} from '~/modules/system/settings/change';

import { changeMailbox } from '../shop-mailbox/change-mailbox.ts';
import { afterSettings } from './after-settings.ts';
import { checkSettings } from './check-settings.ts';
import { readSettingRow } from './read/owner-settings.ts';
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
    const faults = results.flatMap((result): unknown[] =>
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
    const { content, encryptedKeys, group, mailbox, version } = change;
    let result: SaveSettingsResult;
    try {
        ({ result } = await saveSettings(scope).run({
            input: {
                channel: Channel.Dashboard,
                content,
                encryptedKeys,
                group,
                person,
                version,
            },
        }));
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
        isFollowedUp: await followUp(scope, group, works),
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

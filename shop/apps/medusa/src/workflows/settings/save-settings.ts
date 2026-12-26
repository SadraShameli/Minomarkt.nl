import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import type { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    type SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '../../lib/problem.ts';
import { actorOf } from '../../modules/staff/access/log.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import {
    type SavedSetting,
    SettingOutcome,
    type SystemService,
} from '../../modules/system/service.ts';
import {
    type Fields,
    type KeyTexts,
    ownFields,
    putBack,
} from '../../modules/system/settings/change.ts';
import { forgetSettings } from '../../modules/system/settings/read.ts';
import { logAction } from '../access/log-action.ts';
import { readPeople } from './read/owner-settings.ts';

const BOT_BORDER = ':';

export interface SettingsAct {
    readonly channel: Channel;
    readonly group: SettingGroup;
    readonly person: StaffPerson;
    readonly version: string | null;
}

export interface SaveSettingsInput extends SettingsAct {
    readonly content: Fields;
    readonly encryptedKeys: KeyTexts;
    readonly isWhole: boolean;
}

export type SaveSettingsResult =
    | Omit<SavedSetting, 'previous'>
    | {
          readonly outcome: typeof SettingOutcome.Unchanged;
          readonly version: string | null;
      };

type Undo = Pick<SavedSetting, 'previous' | 'version'> & {
    readonly group: SettingGroup;
};

function namesForLog(fields: readonly string[]): string[] {
    return [
        ...new Set(
            fields.map((field) => field.slice(field.indexOf(BOT_BORDER) + 1)),
        ),
    ];
}

async function refuseStale(
    scope: MedusaContainer,
    person: string | null,
    time: Date | null,
): Promise<never> {
    const people = await readPeople(scope, [person]);
    return throwProblem(ProblemCode.ChangedMeanwhile, {
        state: null,
        person: person === null ? null : (people.get(person)?.name ?? null),
        at: time === null ? null : new Date(time).toISOString(),
        start: null,
    });
}

const writeSettingStep = createStep(
    'write-setting',
    async (
        {
            content,
            encryptedKeys,
            group,
            isWhole,
            person,
            version,
        }: SaveSettingsInput,
        { container },
    ): Promise<StepResponse<SaveSettingsResult, Undo | null>> => {
        const system: SystemService = container.resolve(SYSTEM_MODULE);
        const result = await system.changeSetting({
            change: (stored) =>
                isWhole
                    ? putBack(group, stored, content)
                    : { ...stored, ...ownFields(group, content) },
            encryptedKeys,
            group,
            person: person.id,
            version,
        });
        if (result.outcome === SettingOutcome.ChangedMeanwhile) {
            return refuseStale(container, result.person, result.time);
        }
        if (result.outcome === SettingOutcome.Unchanged) {
            return new StepResponse(result, null);
        }
        forgetSettings(group);
        const { previous, ...saved } = result;
        return new StepResponse(saved, {
            group,
            previous,
            version: saved.version,
        });
    },
    async (undo, { container }) => {
        if (!undo) {
            return;
        }
        const system: SystemService = container.resolve(SYSTEM_MODULE);
        await system.undoSettingChange(undo.group, undo);
        forgetSettings(undo.group);
    },
);

export const saveSettings = createWorkflow(
    'save-settings',
    (input: SaveSettingsInput) => {
        const result = writeSettingStep(input);
        when(
            { result },
            ({ result: { outcome } }) => outcome === SettingOutcome.Saved,
        ).then(() => {
            const work = transform(
                { input, result },
                ({ input: { channel, group, person }, result: saved }) => {
                    const fields =
                        saved.outcome === SettingOutcome.Saved
                            ? [...saved.fields]
                            : [];
                    return {
                        event: { group, fields },
                        line: {
                            action: StaffAction.SettingsChange,
                            channel,
                            details: {
                                fields: namesForLog(fields),
                                group,
                                versionId: saved.version ?? undefined,
                            },
                            key: `${StaffAction.SettingsChange}:${saved.version}`,
                            person: actorOf(person),
                            result: ActionResult.Done,
                            subject: group,
                        },
                    };
                },
            );
            emitEventStep({
                eventName: ShopEvent.SettingsChanged,
                data: work.event,
            });
            logAction(work.line);
        });
        return new WorkflowResponse(result);
    },
);

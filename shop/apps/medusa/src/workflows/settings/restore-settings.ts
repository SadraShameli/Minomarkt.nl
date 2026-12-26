import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readVersionContent } from './read/owner-settings.ts';
import { saveSettings, type SettingsAct } from './save-settings.ts';

export interface RestoreSettingsInput extends SettingsAct {
    readonly earlierVersion: string;
}

interface EarlierVersion {
    readonly group: SettingGroup;
    readonly id: string;
}

const readVersionStep = createStep(
    'read-setting-version',
    async ({ group, id }: EarlierVersion, { container }) =>
        new StepResponse(await readVersionContent(container, group, id)),
);

export const restoreSettings = createWorkflow(
    'restore-settings',
    (input: RestoreSettingsInput) => {
        const content = readVersionStep({
            group: input.group,
            id: input.earlierVersion,
        });
        const change = transform(
            { content, input },
            ({
                content: earlier,
                input: { channel, group, person, version },
            }) => ({
                channel,
                content: earlier,
                encryptedKeys: {},
                group,
                isWhole: true,
                person,
                version,
            }),
        );
        return new WorkflowResponse(saveSettings.runAsStep({ input: change }));
    },
);

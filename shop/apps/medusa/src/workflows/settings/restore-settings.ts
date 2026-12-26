import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { Photo } from '@minomarkt/shared/shapes/catalogue';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import type { Fields } from '../../modules/system/settings/change.ts';
import { readPhotoOfNow } from '../content/ask-photos.ts';
import { readVersionContent } from './read/owner-settings.ts';
import { saveSettings, type SettingsAct } from './save-settings.ts';

export interface RestoreSettingsInput extends SettingsAct {
    readonly earlierVersion: string;
}

interface EarlierVersion {
    readonly group: SettingGroup;
    readonly id: string;
}

const PHOTO_FIELDS: Readonly<Partial<Record<SettingGroup, string>>> = {
    [SettingGroup.Company]: 'logo',
    [SettingGroup.Restaurant]: 'photo',
};

export async function withPhotoOfNow(
    group: SettingGroup,
    content: Fields,
): Promise<Fields> {
    const field = PHOTO_FIELDS[group];
    const earlier = Photo.safeParse(field && content[field]);
    return field && earlier.success
        ? { ...content, [field]: await readPhotoOfNow(earlier.data.id) }
        : content;
}

const readVersionStep = createStep(
    'read-setting-version',
    async ({ group, id }: EarlierVersion, { container }) =>
        new StepResponse(
            await withPhotoOfNow(
                group,
                await readVersionContent(container, group, id),
            ),
        ),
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

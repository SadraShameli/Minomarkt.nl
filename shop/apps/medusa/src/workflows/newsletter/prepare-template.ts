import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { newsletterTemplate } from '@minomarkt/emails/messages/customers/newsletter-template';
import { NewsletterSettings } from '@minomarkt/shared/settings/newsletter';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import type { BrevoAnswer, BrevoReading } from '../../lib/brevo/answers.ts';
import {
    type Brevo,
    type NamedTemplate,
    openBrevo,
} from '../../lib/brevo/client.ts';
import { readShopDetails } from '../messages/shop-details.ts';
import { readOwnerSettings } from '../settings/read/owner-settings.ts';
import { saveSettings, type SettingsAct } from '../settings/save-settings.ts';

export type PrepareTemplateInput = Pick<SettingsAct, 'channel' | 'person'>;

export interface PreparedTemplate {
    readonly templateId: number;
}

function faultOf({ result, status }: BrevoAnswer): Error {
    return new Error(
        `Brevo did not save the confirmation mail: ${result}, ` +
            `status ${status ?? 'none'}`,
    );
}

function valueOf<Value>(reading: BrevoReading<Value>): Value {
    if (!reading.ok) {
        throw faultOf(reading.answer);
    }
    return reading.value;
}

function findKnown(
    templates: readonly NamedTemplate[],
    storedId: string,
    name: string,
): number | null {
    const known =
        templates.find(({ id }) => String(id) === storedId) ??
        templates.find((template) => template.name === name);
    return known?.id ?? null;
}

export async function saveTemplateAtBrevo(
    brevo: Brevo | null,
    storedId: string,
): Promise<number> {
    if (brevo === null) {
        throw new Error('Brevo has no key or no list in the settings yet');
    }
    const template = await newsletterTemplate(await readShopDetails());
    const templates = valueOf(await brevo.findTemplates());
    const id = valueOf(
        await brevo.saveTemplate(
            findKnown(templates, storedId, template.name),
            template,
        ),
    );
    if (!valueOf(await brevo.isInviteTemplate(id))) {
        throw new Error(
            `Brevo does not accept template ${id} for a double sign-up`,
        );
    }
    return id;
}

const saveTemplateStep = createStep(
    { maxRetries: 0, name: 'save-template-at-brevo' },
    async (_: PrepareTemplateInput, { container }) => {
        const { content, version } = await readOwnerSettings(
            container,
            SettingGroup.Newsletter,
        );
        const templateId = await saveTemplateAtBrevo(
            await openBrevo(),
            NewsletterSettings.parse(content).brevoTemplateId,
        );
        return new StepResponse({ templateId, version });
    },
);

export const prepareTemplate = createWorkflow(
    'prepare-template',
    (input: WorkflowData<PrepareTemplateInput>) => {
        const saved = saveTemplateStep(input);
        saveSettings.runAsStep({
            input: transform(
                { input, saved },
                ({
                    input: { channel, person },
                    saved: { templateId, version },
                }) => ({
                    channel,
                    content: { brevoTemplateId: String(templateId) },
                    encryptedKeys: {},
                    group: SettingGroup.Newsletter,
                    isWhole: false,
                    person,
                    version,
                }),
            ),
        });
        return new WorkflowResponse(
            transform(
                { saved },
                ({ saved: { templateId } }): PreparedTemplate => ({
                    templateId,
                }),
            ),
        );
    },
);

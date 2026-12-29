import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { newsletterTemplate } from '@minomarkt/emails/messages/newsletter';
import { NewsletterSettings } from '@minomarkt/shared/settings/newsletter';
import {
    DEFAULT_LOCALE,
    type Locale,
    LOCALES,
} from '@minomarkt/shared/values/locale';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import type { BrevoAnswer, BrevoReading } from '~/lib/brevo/answers';
import { type Brevo, type NamedTemplate, openBrevo } from '~/lib/brevo/client';
import { allInOrder } from '~/lib/do-each';
import { readShopDetails } from '~/workflows/messages/shop-details';
import { readOwnerSettings } from '~/workflows/settings/read/owner-settings';
import {
    saveSettings,
    type SaveSettingsInput,
} from '~/workflows/settings/save-settings';

export type PrepareTemplateInput = Pick<
    SaveSettingsInput,
    'channel' | 'person'
>;

export interface PreparedTemplate {
    readonly templateId: number;
    readonly templateIds: TemplateIds;
}

type TemplateIds = NewsletterSettings['brevoTemplateIds'];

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

async function saveTemplateAtBrevo(
    brevo: Brevo,
    templates: readonly NamedTemplate[],
    storedId: string,
    locale: Locale,
): Promise<number> {
    const template = await newsletterTemplate(await readShopDetails(), locale);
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

async function saveTemplatesAtBrevo(
    brevo: Brevo | null,
    { brevoTemplateId, brevoTemplateIds }: NewsletterSettings,
): Promise<PreparedTemplate> {
    if (brevo === null) {
        throw new Error('Brevo has no key or no list in the settings yet');
    }
    const templates = valueOf(await brevo.findTemplates());
    const others = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE);
    const [templateId, ...otherIds] = await allInOrder([
        saveTemplateAtBrevo(brevo, templates, brevoTemplateId, DEFAULT_LOCALE),
        ...others.map((locale) =>
            saveTemplateAtBrevo(
                brevo,
                templates,
                brevoTemplateIds[locale] ?? '',
                locale,
            ),
        ),
    ]);
    const templateIds: TemplateIds = Object.fromEntries(
        others.map((locale, place) => [locale, String(otherIds[place])]),
    );
    return { templateId, templateIds };
}

const saveTemplateStep = createStep(
    { maxRetries: 0, name: 'save-template-at-brevo' },
    async (_: PrepareTemplateInput, { container }) => {
        const { content, version } = await readOwnerSettings(
            container,
            SettingGroup.Newsletter,
        );
        const saved = await saveTemplatesAtBrevo(
            await openBrevo(),
            NewsletterSettings.parse(content),
        );
        return new StepResponse({ ...saved, version });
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
                    saved: { templateId, templateIds, version },
                }) => ({
                    channel,
                    content: {
                        brevoTemplateId: String(templateId),
                        brevoTemplateIds: templateIds,
                    },
                    encryptedKeys: {},
                    group: SettingGroup.Newsletter,
                    person,
                    version,
                }),
            ),
        });
        return new WorkflowResponse(
            transform(
                { saved },
                ({ saved: { templateId, templateIds } }): PreparedTemplate => ({
                    templateId,
                    templateIds,
                }),
            ),
        );
    },
);

import { createMedusaContainer } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { DEFAULT_LOCALE, LOCALES } from '@minomarkt/shared/values/locale';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BrevoResult } from '~/lib/brevo/answers';
import type { InviteTemplate, NamedTemplate } from '~/lib/brevo/client';
import { prepareTemplate } from '~/workflows/newsletter/prepare-template';

const { brevo, saved, state } = vi.hoisted(() => ({
    brevo: {
        findTemplates: vi.fn(),
        isInviteTemplate: vi.fn(),
        saveTemplate: vi.fn(),
    },
    saved: vi.fn(),
    state: { isOpen: true, storedId: '' },
}));

vi.mock('~/lib/brevo/client', () => ({
    openBrevo: async () => (state.isOpen ? brevo : null),
}));
vi.mock('~/workflows/messages/shop-details', () => ({
    readShopDetails: async () => ({
        address: {
            city: 'Voorbeeldstad',
            postcode: '1234 AB',
            street: 'Voorbeeldstraat 1',
        },
        dashboardUrl: 'https://beheer.example.test/app',
        email: 'winkel@example.test',
        kvk: '12345678',
        logoUrl: null,
        name: 'Verzonnen winkel',
        phone: '0200001234',
        siteUrl: 'https://www.example.test/',
    }),
}));
vi.mock('~/workflows/settings/read/owner-settings', () => ({
    readOwnerSettings: async () => ({
        content: { brevoTemplateId: state.storedId },
        keys: {},
        version: 'version_1',
    }),
}));
vi.mock('~/workflows/settings/save-settings', () => ({
    saveSettings: createWorkflow(
        'save-settings',
        (input: Record<string, unknown>) => {
            const save = createStep(
                'write-setting',
                async (given: Record<string, unknown>) => {
                    saved(given);
                    return new StepResponse(null);
                },
            );
            return new WorkflowResponse(save(input));
        },
    ),
}));

const NAME = 'Mino nieuwsbrief bevestigen';
const NUMBER = 12;
const PERSON = {
    email: 'eigenaar@example.test',
    id: 'staff_owner',
    name: 'Verzonnen Eigenaar',
    role: Role.Owner,
    secondStepDone: true,
    telegramNumbers: [],
    userId: null,
};

let templates: NamedTemplate[];

function start() {
    return prepareTemplate(createMedusaContainer()).run({
        input: { channel: Channel.System, person: PERSON },
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    state.isOpen = true;
    state.storedId = '';
    templates = [{ id: 3, name: 'Another mail' }];
    brevo.findTemplates.mockImplementation(async () => ({
        ok: true,
        value: templates,
    }));
    brevo.saveTemplate.mockImplementation(
        async (id: number | null, { name }: InviteTemplate) => {
            const saveAs =
                id ?? (name === NAME ? NUMBER : NUMBER + templates.length);
            if (id === null) {
                templates.push({ id: saveAs, name });
            }
            return { ok: true, value: saveAs };
        },
    );
    brevo.isInviteTemplate.mockResolvedValue({ ok: true, value: true });
});

describe('prepare-template', () => {
    it('makes the mail with the link of Brevo and keeps its number', async () => {
        const { result } = await start();

        expect(result).toMatchObject({ templateId: NUMBER });
        expect(Object.keys(result.templateIds).toSorted()).toEqual(
            LOCALES.filter((locale) => locale !== DEFAULT_LOCALE).toSorted(),
        );
        expect(brevo.saveTemplate).toHaveBeenCalledWith(
            null,
            expect.objectContaining({
                html: expect.stringContaining('{{ params.DOIurl }}') as unknown,
                name: NAME,
                tag: 'optin',
            }),
        );
        expect(saved).toHaveBeenCalledWith(
            expect.objectContaining({
                content: {
                    brevoTemplateId: String(NUMBER),
                    brevoTemplateIds: result.templateIds,
                },
                person: PERSON,
                version: 'version_1',
            }),
        );
    });

    it('changes the same mail at a second start', async () => {
        await start();
        await start();

        expect(brevo.saveTemplate).toHaveBeenCalledWith(
            NUMBER,
            expect.objectContaining({ name: NAME }),
        );
        expect(templates).toHaveLength(1 + LOCALES.length);
    });

    it('takes the stored number before the name', async () => {
        state.storedId = '3';
        templates.push({ id: 8, name: NAME });
        await start();

        expect(brevo.saveTemplate).toHaveBeenCalledWith(3, expect.anything());
    });

    it('says so when Brevo does not accept the mail', async () => {
        brevo.isInviteTemplate.mockResolvedValue({ ok: true, value: false });

        await expect(start()).rejects.toThrow(
            'Brevo does not accept template 12 for a double sign-up',
        );
        expect(saved).not.toHaveBeenCalled();
    });

    it('stops when Brevo is silent, before anything is made', async () => {
        brevo.findTemplates.mockResolvedValue({
            answer: {
                result: BrevoResult.TryAgain,
                status: null,
                waitSeconds: null,
            },
            ok: false,
        });

        await expect(start()).rejects.toThrow('try_again, status none');
        expect(brevo.saveTemplate).not.toHaveBeenCalled();
    });

    it('stops without a key', async () => {
        state.isOpen = false;

        await expect(start()).rejects.toThrow('Brevo has no key');
    });
});

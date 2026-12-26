import { createMedusaContainer } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BrevoResult } from '../../../src/lib/brevo/answers.ts';
import type {
    InviteTemplate,
    NamedTemplate,
} from '../../../src/lib/brevo/client.ts';
import { prepareTemplate } from '../../../src/workflows/newsletter/prepare-template.ts';

const { brevo, saved, state } = vi.hoisted(() => ({
    brevo: {
        findTemplates: vi.fn(),
        isInviteTemplate: vi.fn(),
        saveTemplate: vi.fn(),
    },
    saved: vi.fn(),
    state: { isOpen: true, storedId: '' },
}));

vi.mock('../../../src/lib/brevo/client.ts', () => ({
    openBrevo: async () => (state.isOpen ? brevo : null),
}));
vi.mock('../../../src/workflows/messages/shop-details.ts', () => ({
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
vi.mock(
    '../../../src/workflows/settings/read/owner-settings.ts',
    () => ({
        readOwnerSettings: async () => ({
            content: { brevoTemplateId: state.storedId },
            keys: {},
            version: 'version_1',
        }),
    }),
);
vi.mock('../../../src/workflows/settings/save-settings.ts', () => ({
    saveSettings: createWorkflow('save-settings', (input: object) => {
        const save = createStep('write-setting', async (given: object) => {
            saved(given);
            return new StepResponse(null);
        });
        return new WorkflowResponse(save(input));
    }),
}));

const NAME = 'Mino nieuwsbrief bevestigen';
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
            const saveAs = id ?? 12;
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

        expect(result).toEqual({ templateId: 12 });
        expect(brevo.saveTemplate).toHaveBeenCalledWith(
            null,
            expect.objectContaining({
                html: expect.stringContaining('{{ params.DOIurl }}'),
                name: NAME,
                tag: 'optin',
            }),
        );
        expect(saved).toHaveBeenCalledWith(
            expect.objectContaining({
                content: { brevoTemplateId: '12' },
                isWhole: false,
                person: PERSON,
                version: 'version_1',
            }),
        );
    });

    it('changes the same mail at a second start', async () => {
        await start();
        await start();

        expect(brevo.saveTemplate).toHaveBeenLastCalledWith(
            12,
            expect.anything(),
        );
        expect(templates).toHaveLength(2);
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

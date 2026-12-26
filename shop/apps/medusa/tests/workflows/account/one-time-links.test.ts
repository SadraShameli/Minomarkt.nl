import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { LinkKind } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PEOPLE_MODULE } from '../../../src/modules/people/index.ts';
import type { NewLink } from '../../../src/modules/people/service.ts';
import {
    type AccountLinkKind,
    linkAddress,
    makeOneTimeLink,
    useOneTimeLink,
} from '../../../src/workflows/account/one-time-links.ts';

const people = {
    deleteOneTimeLinks: vi.fn(),
    makeLink: vi.fn(),
    updateOneTimeLinks: vi.fn(),
    useLink: vi.fn(),
};

const failWhen = createStep('fail-when', async (fails: boolean) => {
    if (fails) {
        throw new Error('invented fault');
    }
    return new StepResponse(null);
});

const makeTest = createWorkflow(
    'test-make-link',
    (input: WorkflowData<{ fails: boolean; link: NewLink<AccountLinkKind> }>) => {
        const made = makeOneTimeLink(input.link);
        failWhen(input.fails);
        return new WorkflowResponse(made);
    },
);

const useTest = createWorkflow(
    'test-use-link',
    (input: WorkflowData<{ code: string; fails: boolean }>) => {
        const used = useOneTimeLink({
            code: input.code,
            kind: LinkKind.SetPassword,
        });
        failWhen(input.fails);
        return new WorkflowResponse(used);
    },
);

const link: NewLink<AccountLinkKind> = {
    kind: LinkKind.SignIn,
    subject: 'cus_1',
    target: null,
};

let scope: MedusaContainer;

beforeEach(() => {
    vi.resetAllMocks();
    scope = createMedusaContainer();
    scope.register(PEOPLE_MODULE, asValue(people));
    people.makeLink.mockResolvedValue({
        code: 'invented',
        expiresAt: new Date('2030-01-09T12:00:00Z'),
        id: 'link_1',
    });
    people.useLink.mockResolvedValue({
        id: 'link_1',
        subject: 'cus_1',
        target: null,
    });
});

describe('a link in a mail', () => {
    it.each([
        [LinkKind.SignIn, 'mino_auth'],
        [LinkKind.EmailChange, 'mino_email_link'],
        [LinkKind.EmailUndo, 'mino_email_undo'],
        [LinkKind.SetPassword, 'code'],
        [LinkKind.ClaimOrders, 'code'],
        [LinkKind.Privacy, 'code'],
    ] as const)('of the kind %s is named %s', (kind, name) => {
        expect(linkAddress(kind, 'invented')).toBe(
            `/account/link/open?${name}=invented`,
        );
    });

    it('comes with its address and end', async () => {
        const { result } = await makeTest(scope).run({
            input: { fails: false, link },
        });
        expect(result).toEqual({
            address: '/account/link/open?mino_auth=invented',
            code: 'invented',
            expiresAt: '2030-01-09T12:00:00.000Z',
            id: 'link_1',
        });
        expect(people.deleteOneTimeLinks).not.toHaveBeenCalled();
    });

    it('goes away when a later step fails', async () => {
        await expect(
            makeTest(scope).run({ input: { fails: true, link } }),
        ).rejects.toThrow('invented fault');
        expect(people.deleteOneTimeLinks).toHaveBeenCalledExactlyOnceWith(
            'link_1',
        );
    });

    it('works again when what it was used for failed', async () => {
        await expect(
            useTest(scope).run({ input: { code: 'invented', fails: true } }),
        ).rejects.toThrow('invented fault');
        expect(people.updateOneTimeLinks).toHaveBeenCalledExactlyOnceWith({
            id: 'link_1',
            used_at: null,
        });
    });
});

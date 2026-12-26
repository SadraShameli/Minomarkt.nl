import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import type { LinkKind } from '@minomarkt/shared/values/people';

import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import { parameterOf } from '../../modules/people/link-code.ts';
import type { NewLink, PeopleService } from '../../modules/people/service.ts';

const OPEN_LINK = '/account/link/open';

export type AccountLinkKind =
    | typeof LinkKind.ClaimOrders
    | typeof LinkKind.EmailChange
    | typeof LinkKind.EmailUndo
    | typeof LinkKind.Privacy
    | typeof LinkKind.SetPassword
    | typeof LinkKind.SignIn;

export function linkAddress(kind: AccountLinkKind, code: string): string {
    return `${OPEN_LINK}?${new URLSearchParams({ [parameterOf(kind)]: code })}`;
}

export const makeOneTimeLink = createStep(
    'make-one-time-link',
    async (link: NewLink<AccountLinkKind>, { container }) => {
        const { code, expiresAt, id } = await container
            .resolve<PeopleService>(PEOPLE_MODULE)
            .makeLink(link);
        return new StepResponse(
            {
                address: linkAddress(link.kind, code),
                code,
                expiresAt: expiresAt.toISOString(),
                id,
            },
            id,
        );
    },
    async (id, { container }) => {
        if (id) {
            await container
                .resolve<PeopleService>(PEOPLE_MODULE)
                .deleteOneTimeLinks(id);
        }
    },
);

export const useOneTimeLink = createStep(
    'use-one-time-link',
    async (
        input: { readonly code: string; readonly kind: AccountLinkKind },
        { container },
    ) => {
        const link = await container
            .resolve<PeopleService>(PEOPLE_MODULE)
            .useLink(input);
        return new StepResponse(link, link.id);
    },
    async (id, { container }) => {
        if (id) {
            await container
                .resolve<PeopleService>(PEOPLE_MODULE)
                .updateOneTimeLinks({ id, used_at: null });
        }
    },
);

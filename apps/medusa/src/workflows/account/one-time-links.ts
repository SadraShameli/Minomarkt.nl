import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { LinkKind } from '@minomarkt/shared/values/people';

import { PEOPLE_MODULE } from '~/modules/people/index';
import { parameterOf } from '~/modules/people/link-code';
import type { NewLink, PeopleService } from '~/modules/people/service';

const OPEN_LINK = '/account/link/open';
const CONFIRM_MAILBOX = '/winkelmail/';

export type AccountLinkKind =
    | typeof LinkKind.ClaimOrders
    | typeof LinkKind.EmailChange
    | typeof LinkKind.EmailUndo
    | typeof LinkKind.Privacy
    | typeof LinkKind.SetPassword
    | typeof LinkKind.ShopMailbox
    | typeof LinkKind.SignIn;

export function linkAddress(kind: AccountLinkKind, code: string): string {
    const page = kind === LinkKind.ShopMailbox ? CONFIRM_MAILBOX : OPEN_LINK;
    return `${page}?${new URLSearchParams({ [parameterOf(kind)]: code })}`;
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

export const ACCOUNT_LINK_KINDS: readonly AccountLinkKind[] = [
    LinkKind.ClaimOrders,
    LinkKind.EmailChange,
    LinkKind.EmailUndo,
    LinkKind.Privacy,
    LinkKind.SetPassword,
    LinkKind.SignIn,
];

export const endOpenLinks = createStep(
    'end-open-links',
    async (
        input: {
            readonly kinds: readonly AccountLinkKind[];
            readonly since: string | null;
            readonly subjects: readonly string[];
        },
        { container },
    ) => {
        const ended = await container
            .resolve<PeopleService>(PEOPLE_MODULE)
            .endLinks({
                kinds: input.kinds,
                since: input.since === null ? null : new Date(input.since),
                subjects: input.subjects,
            });
        return new StepResponse(undefined, ended);
    },
    async (ended, { container }) => {
        if (ended) {
            await container
                .resolve<PeopleService>(PEOPLE_MODULE)
                .updateOneTimeLinks(ended.map((id) => ({ id, used_at: null })));
        }
    },
);

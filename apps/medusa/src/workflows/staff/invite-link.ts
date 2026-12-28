import type { InviteDTO, MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import { LinkKind } from '@minomarkt/shared/values/people';

import { throwProblem } from '~/lib/problem';
import { peopleOf } from '~/modules/people/people-of';

const PART_END = '.';

type Invitation = Pick<InviteDTO, 'expires_at' | 'id' | 'token'>;

export interface InviteLink extends Pick<InviteDTO, 'expires_at' | 'id'> {
    readonly address: string;
}

export async function makeInviteLink(
    scope: MedusaContainer,
    { expires_at, id, token }: Invitation,
) {
    const people = peopleOf(scope);
    const ended = await people.endLinks({
        kinds: [LinkKind.StaffInvite],
        since: null,
        subjects: [id],
    });
    const { code, id: linkId } = await people.makeLink({
        kind: LinkKind.StaffInvite,
        subject: id,
        target: null,
    });
    const shown = [...token.split(PART_END).slice(0, -1), code].join(PART_END);
    const link: InviteLink = {
        address: `/invite?${new URLSearchParams({ token: shown })}`,
        expires_at,
        id,
    };
    return { ended, link, linkId };
}

export const makeInviteLinkStep = createStep(
    'make-invite-link',
    async ([invite]: Invitation[], { container }) => {
        if (!invite) {
            throw new Error('Medusa gave no invitation back');
        }
        const { ended, link, linkId } = await makeInviteLink(container, invite);
        return new StepResponse(link, { ended, linkId });
    },
    async (made, { container }) => {
        if (made) {
            const people = peopleOf(container);
            await people.deleteOneTimeLinks(made.linkId);
            await people.updateOneTimeLinks(
                made.ended.map((id) => ({ id, used_at: null })),
            );
        }
    },
);

export async function readInvitationOf(
    scope: MedusaContainer,
    shown: string,
): Promise<InviteDTO> {
    const { kind, subject } = await peopleOf(scope).lookAtLink({
        code: shown.split(PART_END).at(-1) ?? '',
    });
    if (kind !== LinkKind.StaffInvite || subject === null) {
        return throwProblem(ProblemCode.LinkUnknown, {});
    }
    const users = scope.resolve(Modules.USER);
    const { token } = await users.retrieveInvite(subject);
    return users.validateInviteToken(token);
}

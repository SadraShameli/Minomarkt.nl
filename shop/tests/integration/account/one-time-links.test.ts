import { createHash } from 'node:crypto';

import { addMinutes } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { LinkKind } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { readProblem } from '../../../apps/medusa/src/lib/problem.ts';
import { PEOPLE_MODULE } from '../../../apps/medusa/src/modules/people/index.ts';
import type { PeopleService } from '../../../apps/medusa/src/modules/people/service.ts';
import { type StartedShop, startShop } from '../start.ts';

const ABOUT = { subject: 'cus_invented', target: 'new@example.test' };

let shop: StartedShop;
let people: PeopleService;

async function problemOf(work: Promise<unknown>) {
    const error = await work.then(
        () => null,
        (reason: unknown) => reason,
    );
    return readProblem(error)?.code;
}

beforeAll(async () => {
    shop = await startShop();
    people = shop.scope.resolve<PeopleService>(PEOPLE_MODULE);
});

afterAll(async () => {
    await shop?.stop();
});

describe('a link that works once', () => {
    it('gives one success for ten uses at the same moment', async () => {
        const kind = LinkKind.EmailChange;
        const { code, id } = await people.makeLink({ kind, ...ABOUT });
        const uses = await Promise.allSettled(
            Array.from({ length: 10 }, () => people.useLink({ code, kind })),
        );
        expect(
            uses.flatMap((use) =>
                use.status === 'fulfilled' ? [use.value] : [],
            ),
        ).toEqual([{ id, ...ABOUT }]);
        expect(
            uses.flatMap((use) =>
                use.status === 'rejected'
                    ? [readProblem(use.reason)?.code]
                    : [],
            ),
        ).toEqual(Array(9).fill(ProblemCode.LinkUsed));
    });

    it('is not used by looking, and tells its kind', async () => {
        const kind = LinkKind.SignIn;
        const { code, id } = await people.makeLink({ kind, ...ABOUT });
        for (let look = 0; look < 3; look += 1) {
            expect(await people.lookAtLink({ code })).toEqual({
                id,
                kind,
                ...ABOUT,
            });
        }
        await people.useLink({ code, kind });
        expect(await problemOf(people.lookAtLink({ code }))).toBe(
            ProblemCode.LinkUsed,
        );
    });

    it('is unknown under another kind', async () => {
        const { code } = await people.makeLink({
            kind: LinkKind.StockAlert,
            ...ABOUT,
        });
        expect(
            await problemOf(
                people.useLink({ code, kind: LinkKind.SetPassword }),
            ),
        ).toBe(ProblemCode.LinkUnknown);
    });

    it('is refused after its end', async () => {
        const kind = LinkKind.Privacy;
        const { code, id } = await people.makeLink({ kind, ...ABOUT });
        await people.updateOneTimeLinks({
            expires_at: addMinutes(new Date(), -1),
            id,
        });
        expect(await problemOf(people.lookAtLink({ code }))).toBe(
            ProblemCode.LinkExpired,
        );
        expect(await problemOf(people.useLink({ code, kind }))).toBe(
            ProblemCode.LinkExpired,
        );
    });

    it('keeps an undo link of the old shop working', async () => {
        const code = 'cd'.repeat(32);
        const kind = LinkKind.EmailUndo;
        await people.createOneTimeLinks({
            code_hash: createHash('sha256')
                .update(`mino_email_undo${code}`)
                .digest('hex'),
            expires_at: addMinutes(new Date(), 60),
            kind,
            ...ABOUT,
        });
        expect(await people.useLink({ code, kind })).toMatchObject(ABOUT);
    });

    it('is open for good for the newsletter', async () => {
        const kind = LinkKind.Newsletter;
        const { code, expiresAt, id } = await people.makeLink({
            kind,
            ...ABOUT,
        });
        expect(expiresAt).toBeNull();
        expect(await people.useLink({ code, kind })).toEqual({ id, ...ABOUT });
        expect(await people.useLink({ code, kind })).toEqual({ id, ...ABOUT });
    });
});

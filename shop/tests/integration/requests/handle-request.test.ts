import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel, Role } from '@minomarkt/shared/values/people';
import {
    FormKind,
    RequestAction,
    RequestBox,
    SignupState,
} from '@minomarkt/shared/values/requests';
import { ActionResult } from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { readProblem } from '../../../apps/medusa/src/lib/problem.ts';
import { PEOPLE_MODULE } from '../../../apps/medusa/src/modules/people/index.ts';
import type { PeopleService } from '../../../apps/medusa/src/modules/people/service.ts';
import { REQUESTS_MODULE } from '../../../apps/medusa/src/modules/requests/index.ts';
import type { RequestsService } from '../../../apps/medusa/src/modules/requests/service.ts';
import { STAFF_MODULE } from '../../../apps/medusa/src/modules/staff/index.ts';
import type { StaffService } from '../../../apps/medusa/src/modules/staff/service.ts';
import {
    askToHandle,
    handleConfirmed,
    openRequest,
} from '../../../apps/medusa/src/workflows/requests/handle-request.ts';
import { possibleActions } from '../../../apps/medusa/src/workflows/requests/request-views.ts';
import { type StartedShop, startShop } from '../start.ts';

let shop: StartedShop;
let requests: RequestsService;
let people: PeopleService;
let staff: StaffService;
let owner: StaffPerson;
let otherOwner: StaffPerson;
let helperId: string;
let removedId: string;

async function add(changes: Record<string, unknown> = {}): Promise<string> {
    const { id } = await requests.createFormRequests({
        answers: {},
        box: RequestBox.Active,
        form: FormKind.Contact,
        last_touched_at: new Date(),
        name: 'Verzonnen Gast',
        ...changes,
    });
    return id;
}

async function read(id: string) {
    const [row] = await requests.listFormRequests({ id });
    return row;
}

async function problemOf(work: Promise<unknown>) {
    return readProblem(await work.catch((error: unknown) => error));
}

async function ask(
    action: RequestAction,
    ids: readonly string[],
    {
        assignTo = null as string | null,
        person = owner,
        revision = 1,
    } = {},
): Promise<string> {
    const problem = await problemOf(
        askToHandle(shop.scope, person, {
            action,
            assignTo,
            isMany: ids.length > 1,
            requests: ids.map((id) => ({ id, revision })),
        }),
    );
    if (problem?.code !== ProblemCode.NeedsConfirmation) {
        throw new Error(`No question but ${problem?.code}`);
    }
    return problem.values.code;
}

function confirm(code: string, id: string | null, person = owner) {
    return handleConfirmed(shop.scope, person, Channel.Dashboard, code, id);
}

async function handle(
    action: RequestAction,
    id: string,
    options?: Parameters<typeof ask>[2],
) {
    const code = await ask(action, [id], options);
    return (await problemOf(confirm(code, id)))?.code ?? null;
}

beforeAll(async () => {
    shop = await startShop();
    requests = shop.scope.resolve(REQUESTS_MODULE);
    people = shop.scope.resolve(PEOPLE_MODULE);
    staff = shop.scope.resolve(STAFF_MODULE);
    const [member, helper, removed, other] = await staff.createStaffMembers(
        ['owner', 'helper', 'removed', 'other'].map((name) => ({
            email: `${name}@example.test`,
            name,
            removed_at: name === 'removed' ? new Date() : null,
            role:
                name === 'owner' || name === 'other'
                    ? Role.Owner
                    : Role.Staff,
        })),
    );
    owner = {
        email: 'owner@example.test',
        id: member?.id ?? '',
        name: 'owner',
        role: Role.Owner,
        secondStepDone: true,
        telegramNumbers: [],
        userId: null,
    };
    otherOwner = { ...owner, id: other?.id ?? '', name: 'other' };
    helperId = helper?.id ?? '';
    removedId = removed?.id ?? '';
});

afterAll(async () => {
    await shop?.stop();
});

describe('handling a request', () => {
    it.each(Object.values(RequestBox))(
        'does what is possible in %s, and refuses the rest',
        async (box) => {
            for (const action of Object.values(RequestAction)) {
                const id = await add({ box });
                const before = await read(id);
                const isAllowed =
                    before !== undefined &&
                    possibleActions(before).includes(action);
                const assignTo =
                    action === RequestAction.Assign ? helperId : null;
                expect(await handle(action, id, { assignTo })).toBe(
                    isAllowed ? null : ProblemCode.NotPossibleNow,
                );
                const [line] = await staff.listActionLogs({ subject: id });
                expect(line?.result).toBe(
                    isAllowed ? ActionResult.Done : ActionResult.Refused,
                );
            }
        },
    );

    it('keeps who assigned it and when it was closed', async () => {
        const id = await add();
        await handle(RequestAction.Assign, id, { assignTo: helperId });
        await handle(RequestAction.Close, id, { revision: 2 });
        const row = await read(id);
        expect(row).toMatchObject({ assigned_to: helperId, revision: 3 });
        expect(row?.closed_at).toBeInstanceOf(Date);
    });

    it('tells the second of two owners what the first one did', async () => {
        const id = await add();
        const first = await ask(RequestAction.Close, [id]);
        const second = await ask(RequestAction.Trash, [id], {
            person: otherOwner,
        });
        const answers = await Promise.all([
            problemOf(confirm(first, id)),
            problemOf(confirm(second, id, otherOwner)),
        ]);
        const refused = answers.filter((answer) => answer !== null);
        expect(refused).toHaveLength(1);
        expect(refused[0]).toMatchObject({
            code: ProblemCode.ChangedMeanwhile,
            values: { at: expect.any(String), person: expect.any(String) },
        });
        expect((await read(id))?.revision).toBe(2);
    });

    it('refuses an old revision', async () => {
        const id = await add();
        await handle(RequestAction.Close, id);
        expect(await handle(RequestAction.Trash, id)).toBe(
            ProblemCode.ChangedMeanwhile,
        );
        expect((await read(id))?.box).toBe(RequestBox.Active);
    });

    it('assigns nothing to somebody without access', async () => {
        const id = await add();
        const problem = await problemOf(
            askToHandle(shop.scope, owner, {
                action: RequestAction.Assign,
                assignTo: removedId,
                isMany: false,
                requests: [{ id, revision: 1 }],
            }),
        );
        expect(problem?.code).toBe(ProblemCode.NotFound);
    });

    it('uses a confirmation once, and only for its own request', async () => {
        const id = await add();
        const other = await add();
        const wrong = await ask(RequestAction.Trash, [id]);
        expect((await problemOf(confirm(wrong, other)))?.code).toBe(
            ProblemCode.NotFound,
        );
        const code = await ask(RequestAction.Trash, [id]);
        await confirm(code, id);
        expect((await problemOf(confirm(code, id)))?.code).toBe(
            ProblemCode.ConfirmationUsed,
        );
    });

    it('changes the ones that can, and names the others', async () => {
        const good = await add({ box: RequestBox.Spam });
        const wrong = await add();
        const code = await ask(RequestAction.Restore, [good, wrong]);
        expect(await confirm(code, null)).toEqual({
            changed: [good],
            skipped: [{ id: wrong, problem: ProblemCode.NotPossibleNow }],
        });
    });

    it('starts the signup of an approved newsletter request, and stops it again', async () => {
        const id = await add({
            box: RequestBox.Doubtful,
            email: 'gast@example.test',
            form: FormKind.Newsletter,
        });
        await handle(RequestAction.Restore, id);
        const [signup] = await people.listNewsletterSignups({ request_id: id });
        expect(signup?.state).toBe(SignupState.Confirming);
        await handle(RequestAction.Trash, id, { revision: 2 });
        const [stopped] = await people.listNewsletterSignups({
            request_id: id,
        });
        expect(stopped?.state).toBe(SignupState.Cancelled);
        await handle(RequestAction.Delete, id, { revision: 3 });
        expect(await read(id)).toBeUndefined();
        expect(
            await people.listNewsletterSignups({ request_id: id }),
        ).toEqual([]);
        expect(
            await requests.listFormRequestEvents({ request_id: id }),
        ).toEqual([]);
    });

    it('counts as read after opening, once, with the same revision', async () => {
        const id = await add();
        await openRequest(shop.scope, owner, id);
        await openRequest(shop.scope, owner, id);
        expect(await read(id)).toMatchObject({ read: true, revision: 1 });
        expect(
            await requests.listFormRequestEvents({ request_id: id }),
        ).toHaveLength(1);
    });
});

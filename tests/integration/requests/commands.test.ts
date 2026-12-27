import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { PEOPLE_MODULE } from '@minomarkt/medusa/src/modules/people/index';
import type { PeopleService } from '@minomarkt/medusa/src/modules/people/service';
import { REQUESTS_MODULE } from '@minomarkt/medusa/src/modules/requests/index';
import type { RequestsService } from '@minomarkt/medusa/src/modules/requests/service';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import { runCli } from '@minomarkt/medusa/tests/cli/run-cli';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Role } from '@minomarkt/shared/values/people';
import {
    FormKind,
    RequestBox,
    SignupState,
} from '@minomarkt/shared/values/requests';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { subDays } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { makeStaff } from '../customers/invented-owner.ts';
import { type StartedShop, startShop } from '../start.ts';

let shop: StartedShop;
let people: PeopleService;
let requests: RequestsService;
let owner: StaffPerson;
let member: StaffPerson;

async function run(...rawArgs: string[]): Promise<string> {
    const { exitCode, output } = await runCli(...rawArgs);
    if (exitCode !== 0) {
        throw new Error(output);
    }
    return output;
}

function by({ email }: StaffPerson): string[] {
    return ['--person', email];
}

async function addSignup(email: string): Promise<string> {
    const { id } = await requests.createFormRequests({
        answers: { email },
        box: RequestBox.Active,
        email,
        form: FormKind.Newsletter,
        last_touched_at: new Date(),
    });
    return id;
}

async function stateOf(requestId: string): Promise<SignupState | undefined> {
    const [found] = await people.listNewsletterSignups({
        request_id: requestId,
    });
    return found?.state;
}

function logs(action: StaffAction, subject: string) {
    return shop.scope
        .resolve<StaffService>(STAFF_MODULE)
        .listActionLogs({ action, result: ActionResult.Done, subject });
}

beforeAll(async () => {
    shop = await startShop();
    people = shop.scope.resolve(PEOPLE_MODULE);
    requests = shop.scope.resolve(REQUESTS_MODULE);
    owner = await makeStaff(shop.scope);
    member = await makeStaff(shop.scope, Role.Staff);
    const row = {
        box: RequestBox.Active,
        form: FormKind.Contact,
        last_touched_at: new Date(),
    };
    await requests.createFormRequests([
        {
            ...row,
            answers: { message: 'Verzonnen vraag', name: 'Noor Verzonnen' },
            id: 'formreq_new',
            name: 'Noor Verzonnen',
        },
        {
            ...row,
            answers: { message: 'Oude vraag', name: 'Sem Voorbeeld' },
            id: 'formreq_old',
            name: 'Sem Voorbeeld',
        },
    ]);
    await shop.scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)('form_request')
        .where({ id: 'formreq_old' })
        .update({ created_at: subDays(new Date(), 20) });
});

afterAll(() => shop.stop());

describe('requests', () => {
    it.each([[['recent']], [['show', '--id', 'formreq_new']]])(
        '%j refuses without --person',
        async (words) => {
            await expect(run('requests', ...words)).rejects.toThrow(
                '--person',
            );
        },
    );

    it('lists the inbox of the last days', async () => {
        const week = await run('requests', 'recent', ...by(member));
        expect(week).toContain('Noor Verzonnen');
        expect(week).not.toContain('Sem Voorbeeld');
        const all = await run(
            'requests',
            'recent',
            '--days',
            '0',
            ...by(member),
        );
        expect(all).toContain('Sem Voorbeeld');
        expect(await logs(StaffAction.PersonView, 'requests')).toHaveLength(1);
        await expect(
            run('requests', 'recent', '--days', 'veel', ...by(member)),
        ).rejects.toThrow('--days');
    });

    it('shows one with its answers, and writes that down', async () => {
        const shown = await run(
            'requests',
            'show',
            '--id',
            'formreq_new',
            ...by(member),
        );
        expect(shown).toContain('Map: Inbox');
        expect(shown).toContain('Verzonnen vraag');
        expect(await logs(StaffAction.PersonView, 'formreq_new')).toHaveLength(
            1,
        );
        await expect(
            run('requests', 'show', '--id', 'unknown', ...by(member)),
        ).rejects.toThrow();
    });
});

describe('newsletter signups', () => {
    it('shows what waits without an address, then sends it', async () => {
        const id = await addSignup('gast@example.test');
        const command = ['newsletter', 'signups', '--id', id];
        const looked = await run(...command, '--dry-run');
        expect(looked).toContain('wordt nu geprobeerd');
        expect(looked).not.toContain('@');
        expect(await stateOf(id)).toBeUndefined();
        await expect(run(...command, ...by(owner))).rejects.toThrow(
            '--confirm',
        );
        await expect(
            run(...command, ...by(member), '--confirm'),
        ).rejects.toThrow();
        expect(await run(...command, ...by(owner), '--confirm')).toContain(
            'Wacht op klik',
        );
        expect(await stateOf(id)).toBe(SignupState.Confirming);
        expect(await logs(StaffAction.JobRun, id)).toHaveLength(1);
    });

    it('tries a failed one again only with --retry', async () => {
        const id = await addSignup('mislukt@example.test');
        const command = ['newsletter', 'signups', '--id', id];
        await run(...command, ...by(owner), '--confirm');
        const [signup] = await people.listNewsletterSignups({
            request_id: id,
        });
        await people.updateNewsletterSignups({
            attempts: 6,
            id: signup?.id ?? '',
            next_attempt_at: null,
            state: SignupState.Failed,
        });
        expect(await run(...command, '--dry-run')).toContain('--retry');
        await expect(
            run(...command, ...by(owner), '--confirm'),
        ).rejects.toThrow('Aanmelden mislukt');
        await run(...command, '--retry', ...by(owner), '--confirm');
        expect(await stateOf(id)).toBe(SignupState.Confirming);
    });

    it('handles everything that waits', async () => {
        const id = await addSignup('wacht@example.test');
        await requests.createFormRequestEvents({
            action: 'received',
            request_id: id,
            time: new Date(Date.now() - 6 * 60_000),
        });
        expect(await run('newsletter', 'signups', '--dry-run')).toContain(id);
        await run('newsletter', 'signups', ...by(owner), '--confirm');
        expect(await stateOf(id)).toBe(SignupState.Confirming);
    });

    it.each([[['--retry']], [['--id', 'unknown']]])(
        'refuses %j',
        async (words) => {
            await expect(
                run(
                    'newsletter',
                    'signups',
                    ...words,
                    ...by(owner),
                    '--confirm',
                ),
            ).rejects.toThrow();
        },
    );
});

describe('newsletter template', () => {
    it('shows the mail, and never touches Brevo outside live', async () => {
        expect(await run('newsletter', 'template-export')).toContain('<html');
        expect(await run('newsletter', 'template', '--dry-run')).toContain(
            'live site',
        );
        await expect(
            run('newsletter', 'template', ...by(owner), '--confirm'),
        ).rejects.toThrow('live site');
    });
});

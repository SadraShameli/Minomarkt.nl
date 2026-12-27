import { REQUESTS_MODULE } from '@minomarkt/medusa/src/modules/requests/index';
import type { RequestsService } from '@minomarkt/medusa/src/modules/requests/service';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import {
    readRequest,
    readRequests,
    RequestQuestion,
} from '@minomarkt/medusa/src/workflows/requests/read-requests';
import { RequestView } from '@minomarkt/medusa/src/workflows/requests/request-views';
import { Role } from '@minomarkt/shared/values/people';
import { FormKind, RequestBox } from '@minomarkt/shared/values/requests';
import { subDays } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';

const NOW = new Date();

let shop: StartedShop;
let requests: RequestsService;

function row(id: string, changes: Record<string, unknown> = {}) {
    return {
        answers: { message: 'Verzonnen vraag', name: 'Noor Verzonnen' },
        box: RequestBox.Active,
        created_at: NOW,
        form: FormKind.Contact,
        id,
        last_touched_at: NOW,
        name: 'Noor Verzonnen',
        ...changes,
    };
}

async function find(question: Record<string, unknown>): Promise<string[]> {
    const found = await readRequests(
        shop.scope,
        RequestQuestion.parse(question),
    );
    return found.requests.map(({ id }) => id).toSorted();
}

beforeAll(async () => {
    shop = await startShop();
    requests = shop.scope.resolve(REQUESTS_MODULE);
    const member = await shop.scope
        .resolve<StaffService>(STAFF_MODULE)
        .createStaffMembers({
            email: 'weg@example.test',
            name: 'Verzonnen Medewerker',
            on: false,
            role: Role.Staff,
        });
    await requests.createFormRequests([
        row('new'),
        row('closed', {
            assigned_to: member.id,
            closed_at: NOW,
            read: true,
        }),
        row('catering', {
            answers: {
                Gelegenheid: 'Verzonnen feest',
                people: 25,
                wishes: '10% _korting',
            },
            created_at: subDays(NOW, 20),
            form: FormKind.Catering,
            name: 'Sem Voorbeeld',
            phone: '+31612345678',
        }),
        row('letter', {
            email: 'brief@example.test',
            form: FormKind.Newsletter,
        }),
        row('doubtful', { box: RequestBox.Doubtful }),
        row('spam', { box: RequestBox.Spam }),
        row('trash', { box: RequestBox.Trash }),
    ]);
});

afterAll(async () => {
    await shop.stop();
});

describe('reading requests', () => {
    it.each([
        [RequestView.Inbox, ['catering', 'closed', 'letter', 'new']],
        [RequestView.Unread, ['catering', 'letter', 'new']],
        [RequestView.Closed, ['closed']],
        [RequestView.Doubtful, ['doubtful']],
        [RequestView.Spam, ['spam']],
        [RequestView.Trash, ['trash']],
    ])('shows the view %s with its number', async (view, ids) => {
        expect(await find({ view })).toEqual(ids);
        const { numbers } = await readRequests(
            shop.scope,
            RequestQuestion.parse({}),
        );
        expect(numbers[view]).toBe(ids.length);
    });

    it('counts unread without the newsletter, and all doubtful ones', async () => {
        const { unread } = await readRequests(
            shop.scope,
            RequestQuestion.parse({}),
        );
        expect(unread).toBe(3);
    });

    it.each([
        ['0612345678'],
        ['06 1234 5678'],
        ['+31 6 12345678'],
        ['0031612345678'],
        ['+31 (0)6 12345678'],
        ['345678'],
        ['sem'],
        ['verzonnen feest'],
        ['10% _'],
        ['catering'],
    ])('finds the catering request with %s', async (words) => {
        expect(await find({ words })).toEqual(['catering']);
    });

    it.each(['message', '1%k', 'x_korting'])(
        'finds nothing with %s',
        async (words) => {
            expect(await find({ words })).toEqual([]);
        },
    );

    it('joins form, period and words', async () => {
        expect(await find({ days: '7' })).not.toContain('catering');
        expect(await find({ days: '30', form: 'catering' })).toEqual([
            'catering',
        ]);
        expect(await find({ form: 'contact', words: 'sem' })).toEqual([]);
    });

    it('gives an empty page after the last one, with the total', async () => {
        const found = await readRequests(
            shop.scope,
            RequestQuestion.parse({ page: '2' }),
        );
        expect(found).toMatchObject({ requests: [], total: 4 });
    });

    it('shows an answer that the form no longer asks under its own name', async () => {
        const { answers } = await readRequest(shop.scope, 'catering');
        expect(answers).toContainEqual({
            label: 'Gelegenheid',
            value: 'Verzonnen feest',
        });
    });

    it('says that an assigned person has no access any more', async () => {
        const { assignedTo } = await readRequest(shop.scope, 'closed');
        expect(assignedTo?.name).toBe(
            'Verzonnen Medewerker (geen toegang meer)',
        );
    });
});

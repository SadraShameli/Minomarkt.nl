import { showInDashboard } from '@minomarkt/medusa/tests/admin/components/orders/pretend-dashboard';
import {
    type PretendFetch,
    readBody,
} from '@minomarkt/medusa/tests/admin/pretend-shop';
import { submitFormOf } from '@minomarkt/medusa/tests/admin/submit-form-of';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Role } from '@minomarkt/shared/values/people';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { StaffMember } from '~/admin/components/staff/read-staff';
import { StaffPage } from '~/admin/components/staff/staff-page';
import { worksOf } from '~/admin/components/staff/staff-table';

const ask = vi.fn<PretendFetch>();
const COOK: StaffMember = {
    askedEmail: null,
    blockedEmails: [],
    email: 'cook@example.test',
    id: 'staff_cook',
    invitation: null,
    lastSignInAt: '2030-01-09T12:00:00.000Z',
    name: 'Invented Cook',
    on: true,
    role: Role.Staff,
    savedState: 'seen_1',
    secondStepDone: true,
    telegramNumbers: ['1001'],
    userId: 'user_cook',
};
const INVITED: StaffMember = {
    ...COOK,
    email: 'new@example.test',
    id: 'staff_new',
    invitation: {
        expiresAt: '2020-01-09T12:00:00.000Z',
        isExpired: true,
        mail: 'failed',
    },
    lastSignInAt: null,
    name: 'Invented New',
    secondStepDone: false,
    telegramNumbers: [],
    userId: null,
};

let answers: Response[];
let staff: StaffMember[];

function answerOf(changes: object = {}) {
    return {
        link: null,
        noMail: null,
        released: null,
        waitsForEmail: false,
        ...changes,
    };
}

async function choose(work: string): Promise<void> {
    fireEvent.pointerDown(
        screen.getByRole('button', { name: 'staff.change: Invented Cook' }),
        { button: 0, ctrlKey: false },
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: work }));
}

function sent(): unknown[] {
    return ask.mock.calls.flatMap(([address, request]) =>
        request.method === 'GET' ? [] : [[address, readBody(request)]],
    );
}

async function show() {
    showInDashboard(<StaffPage />);
    await screen.findByText('Invented Cook');
}

beforeEach(() => {
    answers = [];
    staff = [COOK, INVITED];
    vi.stubGlobal('fetch', ask);
    ask.mockImplementation(async (address, init) => {
        if (init.method !== 'GET') {
            return answers.shift() ?? Response.json({});
        }
        return Response.json(
            address.endsWith('/me')
                ? {
                      ...COOK,
                      id: 'staff_owner',
                      role: Role.Owner,
                      userId: 'user_owner',
                  }
                : { staff },
        );
    });
});

afterEach(() => {
    cleanup();
    vi.resetAllMocks();
    vi.unstubAllGlobals();
});

describe('the page of staff', () => {
    it('shows an invitation that ended and a mail that failed', async () => {
        await show();
        expect(screen.getByText('staff.invitation.ended')).toBeTruthy();
        expect(screen.getByText('staff.invitation.mailFailed')).toBeTruthy();
        expect(screen.getByText('staff.never')).toBeTruthy();
    });

    it('shows an invitation without a mail', async () => {
        staff = [
            COOK,
            {
                ...INVITED,
                invitation: {
                    expiresAt: '2099-01-09T12:00:00.000Z',
                    isExpired: false,
                    mail: null,
                },
            },
        ];
        await show();
        expect(screen.getByText('staff.invitation.mailNotSent')).toBeTruthy();
    });

    it('invites, explains the Telegram number and gives the link', async () => {
        await show();
        fireEvent.click(screen.getByRole('button', { name: 'staff.add' }));
        fireEvent.change(
            await screen.findByLabelText('staff.fields.name.label'),
            { target: { value: 'Invented Person' } },
        );
        fireEvent.change(screen.getByLabelText('staff.fields.email.label'), {
            target: { value: 'person@example.test' },
        });
        fireEvent.change(
            screen.getByLabelText('staff.fields.telegramNumbers.label'),
            { target: { value: '1002, 1003' } },
        );
        const link = 'https://dashboard.example.test/app/invite?token=x';
        answers = [Response.json(answerOf({ link }))];
        const [, submit] = screen.getAllByText('staff.add', {
            selector: 'button',
        });
        fireEvent.click(submit ?? screen.getByText('staff.add'));
        expect(await screen.findByText(link)).toBeTruthy();
        expect(sent()).toEqual([
            [
                '/admin/shop/staff',
                {
                    email: 'person@example.test',
                    name: 'Invented Person',
                    role: Role.Staff,
                    telegramNumbers: ['1002', '1003'],
                },
            ],
        ]);
    });

    it('shows at the address that it is in use', async () => {
        await show();
        fireEvent.click(screen.getByRole('button', { name: 'staff.add' }));
        const email = await screen.findByLabelText('staff.fields.email.label');
        fireEvent.change(email, { target: { value: COOK.email } });
        fireEvent.change(screen.getByLabelText('staff.fields.name.label'), {
            target: { value: 'Invented Person' },
        });
        answers = [
            Response.json(
                { code: ProblemCode.AddressInUse, values: {} },
                { status: 400 },
            ),
        ];
        submitFormOf(email);
        await waitFor(() =>
            expect(email.getAttribute('aria-invalid')).toBe('true'),
        );
    });

    it.each([COOK.email, 'asked@example.test'])(
        'sends %s while another address waits, so it stops or is mailed again',
        async (typed) => {
            staff = [{ ...COOK, askedEmail: 'asked@example.test' }];
            await show();
            expect(screen.getByText('staff.askedEmail')).toBeTruthy();
            await choose('staff.change');
            const email = await screen.findByLabelText<HTMLInputElement>(
                'staff.fields.email.label',
            );
            expect(email.value).toBe('asked@example.test');
            fireEvent.change(email, { target: { value: typed } });
            answers = [Response.json(answerOf())];
            submitFormOf(email);
            await waitFor(() =>
                expect(sent()).toEqual([
                    [
                        `/admin/shop/staff/${COOK.id}`,
                        { email: typed, seen: 'seen_1', work: 'save' },
                    ],
                ]),
            );
        },
    );

    it('names a blocked address, and lets the owner free it', async () => {
        staff = [{ ...COOK, blockedEmails: [COOK.email] }];
        await show();
        expect(screen.getByText('staff.blocked')).toBeTruthy();
        answers = [Response.json(answerOf({ released: 'released' }))];
        await choose('staff.work.release_address');
        await waitFor(() =>
            expect(sent()).toEqual([
                [`/admin/shop/staff/${COOK.id}`, { work: 'release_address' }],
            ]),
        );
    });

    it('asks to hand over the link when no mail went out', async () => {
        staff = [COOK, { ...INVITED, blockedEmails: [INVITED.email] }];
        await show();
        expect(screen.getByText('staff.invitation.blocked')).toBeTruthy();
        const link = 'https://dashboard.example.test/app/invite?token=x';
        answers = [Response.json(answerOf({ link, noMail: 'blocked' }))];
        fireEvent.pointerDown(
            screen.getByRole('button', { name: 'staff.change: Invented New' }),
            { button: 0, ctrlKey: false },
        );
        fireEvent.click(
            await screen.findByRole('menuitem', {
                name: 'staff.work.invite_again',
            }),
        );
        expect(
            await screen.findByText('staff.invitation.linkOnly'),
        ).toBeTruthy();
        expect(screen.queryByText('staff.invitation.link')).toBeNull();
    });

    it('marks a Telegram number of somebody else', async () => {
        await show();
        fireEvent.click(screen.getByRole('button', { name: 'staff.add' }));
        const numbers = await screen.findByLabelText(
            'staff.fields.telegramNumbers.label',
        );
        fireEvent.change(numbers, { target: { value: '1001' } });
        fireEvent.change(screen.getByLabelText('staff.fields.name.label'), {
            target: { value: 'Invented Person' },
        });
        fireEvent.change(screen.getByLabelText('staff.fields.email.label'), {
            target: { value: 'person@example.test' },
        });
        answers = [
            Response.json(
                {
                    code: ProblemCode.StillUsed,
                    values: { by: [{ id: COOK.id, name: COOK.name }] },
                },
                { status: 400 },
            ),
        ];
        submitFormOf(numbers);
        await waitFor(() =>
            expect(numbers.getAttribute('aria-invalid')).toBe('true'),
        );
    });
});

describe('what an owner can do with a person', () => {
    it.each([
        [
            COOK,
            'staff_owner',
            ['save', 'password_link', 'second_step', 'remove'],
        ],
        [COOK, COOK.id, ['save', 'password_link']],
        [INVITED, 'staff_owner', ['save', 'invite_again', 'remove']],
        [
            { ...INVITED, blockedEmails: [INVITED.email] },
            'staff_owner',
            ['save', 'invite_again', 'release_address', 'remove'],
        ],
        [
            { ...COOK, on: false },
            'staff_owner',
            ['save', 'second_step', 'remove'],
        ],
    ])('fits the person', (member, ownId, works) => {
        expect(worksOf(member, ownId)).toEqual(works);
    });
});

import { Role } from '@minomarkt/shared/values/people';
import type { AuthStrategyFunctionArgs } from 'payload';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { readStaff } from '~/content/sign-in/medusa-staff';
import { medusaStaff } from '~/content/sign-in/strategy';

vi.mock('~/content/sign-in/medusa-staff', () => ({ readStaff: vi.fn() }));

const OWNER = { name: 'Eigenaar', role: Role.Owner, userId: 'user_1' };
const STORED = { id: 1, medusaId: 'user_1', name: 'Eigenaar' };

const create = vi.fn<(asked: { readonly data: unknown }) => unknown>();
const find = vi.fn();
const update = vi.fn();

function signIn() {
    return medusaStaff.authenticate({
        headers: new Headers(),
        payload: { create, find, update },
        req: { method: 'PATCH' },
    } as unknown as AuthStrategyFunctionArgs);
}

afterEach(() => {
    vi.resetAllMocks();
});

describe('medusaStaff', () => {
    it('lets a known owner in with the role of this moment', async () => {
        vi.mocked(readStaff).mockResolvedValue(OWNER);
        find.mockResolvedValue({ docs: [STORED] });
        await expect(signIn()).resolves.toEqual({
            user: {
                ...STORED,
                _strategy: 'medusa-staff',
                collection: 'users',
                role: Role.Owner,
            },
        });
        expect(create).not.toHaveBeenCalled();
        expect(update).not.toHaveBeenCalled();
    });

    it('passes the method on, so a change needs the own origin', async () => {
        vi.mocked(readStaff).mockResolvedValue(null);
        await signIn();
        expect(readStaff).toHaveBeenCalledWith(expect.any(Headers), 'PATCH');
    });

    it.each([null, { ...OWNER, role: Role.Staff }])(
        'lets nobody in for %o, and stores nothing',
        async (staff) => {
            vi.mocked(readStaff).mockResolvedValue(staff);
            await expect(signIn()).resolves.toEqual({ user: null });
            expect(find).not.toHaveBeenCalled();
            expect(create).not.toHaveBeenCalled();
        },
    );

    it('stores a new owner with id and name only', async () => {
        vi.mocked(readStaff).mockResolvedValue(OWNER);
        find.mockResolvedValue({ docs: [] });
        create.mockResolvedValue(STORED);
        await expect(signIn()).resolves.toMatchObject({ user: { id: 1 } });
        expect(create.mock.calls[0]?.[0].data).toEqual({
            medusaId: 'user_1',
            name: 'Eigenaar',
        });
    });

    it('finds the owner that another request stored just before', async () => {
        vi.mocked(readStaff).mockResolvedValue(OWNER);
        find.mockResolvedValueOnce({ docs: [] });
        find.mockResolvedValueOnce({ docs: [STORED] });
        create.mockRejectedValue(new Error('not unique'));
        await expect(signIn()).resolves.toMatchObject({ user: { id: 1 } });
    });

    it('fails when the owner can not be stored', async () => {
        vi.mocked(readStaff).mockResolvedValue(OWNER);
        find.mockResolvedValue({ docs: [] });
        create.mockRejectedValue(new Error('the disk is full'));
        await expect(signIn()).rejects.toThrow('the disk is full');
    });

    it('follows a new name', async () => {
        vi.mocked(readStaff).mockResolvedValue({ ...OWNER, name: 'Nieuw' });
        find.mockResolvedValue({ docs: [STORED] });
        await expect(signIn()).resolves.toMatchObject({
            user: { name: 'Nieuw' },
        });
        expect(update).toHaveBeenCalledWith(
            expect.objectContaining({ data: { name: 'Nieuw' }, id: 1 }),
        );
    });
});

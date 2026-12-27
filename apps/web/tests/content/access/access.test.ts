import { Role } from '@minomarkt/shared/values/people';
import type { AccessArgs, PayloadRequest } from 'payload';
import { describe, expect, it, vi } from 'vitest';

import { nobody } from '~/content/access/nobody';
import { ownerOnly } from '~/content/access/owner';
import { ownerOrPlannedJob } from '~/content/access/planned-job';
import { ownerOrPublishedFile } from '~/content/access/published-file';
import { users } from '~/content/collections/users';

vi.mock('~/environment', () => ({ environment: {} }));

function requestOf(user: object | null): PayloadRequest {
    return { user } as unknown as PayloadRequest;
}

const PERSON = { collection: 'users', id: 1, name: 'Iemand' };
const SIGNED_IN = { ...PERSON, _strategy: 'medusa-staff' };

const owner = requestOf({ ...SIGNED_IN, role: Role.Owner });
const staff = requestOf({ ...SIGNED_IN, role: Role.Staff });
const visitor = requestOf(null);
const plannedJob = requestOf(PERSON);
const otherWay = requestOf({ ...PERSON, _strategy: 'x', role: Role.Owner });

const OTHERS = [
    ['staff', staff],
    ['a visitor', visitor],
    ['the planned job', plannedJob],
    ['someone who signed in another way', otherWay],
] as const;

describe('pages and other content', () => {
    it('are for the owner', () => {
        expect(ownerOnly({ req: owner })).toBe(true);
        expect(ownerOrPlannedJob({ data: { title: 'x' }, req: owner })).toBe(
            true,
        );
    });

    it.each(OTHERS)('are closed to read, add and delete for %s', (_, req) => {
        expect(ownerOnly({ req })).toBe(false);
    });

    it.each(OTHERS)('keep their title from %s', (_, req) => {
        expect(ownerOrPlannedJob({ data: { title: 'x' }, req })).toBe(false);
    });

    it.each(['published', 'draft'])(
        'are set to %s by the planned job',
        (_status) => {
            expect(
                ownerOrPlannedJob({ data: { _status }, req: plannedJob }),
            ).toBe(true);
        },
    );

    it.each([
        { _status: 'published', title: 'x' },
        {},
        null,
        undefined,
        '_status',
    ])('refuse %o from the planned job', (data) => {
        expect(ownerOrPlannedJob({ data, req: plannedJob })).toBe(false);
    });

    it.each([
        ['staff', staff],
        ['a visitor', visitor],
        ['someone who signed in another way', otherWay],
    ])('are not published by %s', (_, req) => {
        const data = { _status: 'published' };
        expect(ownerOrPlannedJob({ data, req })).toBe(false);
    });
});

describe('files', () => {
    it.each([['the owner', owner], ...OTHERS] as const)(
        'are open one by one for %s',
        (_, req) => {
            const question: AccessArgs = {
                data: { filename: 'pizza.webp' },
                isReadingStaticFile: true,
                req,
            };
            expect(ownerOrPublishedFile(question)).toBe(true);
        },
    );

    it.each(['earlier/pizza.webp', '../pizza.webp', '', undefined])(
        'are closed for a file in another folder: %s',
        (filename) => {
            const question: AccessArgs = {
                data: { filename },
                isReadingStaticFile: true,
                req: owner,
            };
            expect(ownerOrPublishedFile(question)).toBe(false);
        },
    );

    it('are a list for the owner', () => {
        expect(ownerOrPublishedFile({ req: owner })).toBe(true);
    });

    it.each(OTHERS)('are no list for %s', (_, req) => {
        expect(ownerOrPublishedFile({ req })).toBe(false);
    });
});

describe('the people that Payload keeps', () => {
    it('are read by the owner only, and changed by nobody', () => {
        expect(users.access).toEqual({
            admin: ownerOnly,
            create: nobody,
            delete: nobody,
            read: ownerOnly,
            unlock: nobody,
            update: nobody,
        });
        expect(nobody()).toBe(false);
    });
});

import { beforeEach, expect, it, vi } from 'vitest';

import { openDrafts, showsDrafts } from '~/server/drafts';

const { isOwner } = vi.hoisted(() => ({ isOwner: vi.fn() }));

vi.mock('react', () => ({
    cache: (make: () => object) => {
        const kept = make();
        return () => kept;
    },
}));
vi.mock('~/content/sign-in/is-owner', () => ({ isOwner }));

beforeEach(() => {
    isOwner.mockReset();
});

it('shows drafts to the owner only, and never a draft page in a list', async () => {
    isOwner.mockResolvedValue(false);
    await expect(openDrafts()).resolves.toBe(false);
    expect(showsDrafts('questions')).toBe(false);
    isOwner.mockResolvedValue(true);
    await expect(openDrafts()).resolves.toBe(true);
    expect(showsDrafts('questions')).toBe(true);
    expect(showsDrafts('menus')).toBe(true);
    expect(showsDrafts('pages')).toBe(false);
});

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { isReplaced } from '../../../infra/release/registry.ts';

const OURS = 'a'.repeat(40);
const NEWEST = 'b'.repeat(40);
const settings = {
    GITHUB_ACTOR: 'invented',
    GITHUB_REPOSITORY: 'invented/shop',
    GITHUB_TOKEN: 'invented',
};

const answer = vi.fn<(address: string) => Promise<Response>>();

function letGitHubSay(status: string): void {
    answer.mockImplementation((address) =>
        Promise.resolve(
            Response.json(
                address.includes('/commits?') ? [{ sha: NEWEST }] : { status },
            ),
        ),
    );
}

beforeEach(() => {
    answer.mockReset();
    vi.stubGlobal('fetch', answer);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

it.each([
    ['holds the newest change of the shop', 'ahead', false],
    ['is the newest change of the shop', 'identical', false],
    ['misses a newer change of the shop', 'behind', true],
    ['stands on another line', 'diverged', true],
])('a commit that %s', async (_, status, expected) => {
    letGitHubSay(status);
    expect(await isReplaced(OURS, 'release', settings)).toBe(expected);
});

it('looks only at changes in the folder of the shop', async () => {
    letGitHubSay('ahead');
    await isReplaced(OURS, 'release', settings);
    const [[first = ''] = [], [second = ''] = []] = answer.mock.calls;
    expect(first).toContain('path=shop');
    expect(first).toContain('sha=release');
    expect(second).toContain(`/compare/${NEWEST}...${OURS}`);
});

it('stops when GitHub gives no clear answer', async () => {
    answer.mockResolvedValue(Response.json([]));
    await expect(isReplaced(OURS, 'release', settings)).rejects.toThrow(
        'GitHub gave no clear answer',
    );
});

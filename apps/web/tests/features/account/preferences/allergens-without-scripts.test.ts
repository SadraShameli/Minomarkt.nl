import { beforeEach, expect, it, vi } from 'vitest';

import { saveAllergensWithoutScripts } from '~/features/account/preferences/allergens-without-scripts';

const mocks = vi.hoisted(() => ({
    goWithMessages: vi.fn(),
    readOwnAllergens: vi.fn(),
    submitAllergens: vi.fn(),
}));

vi.mock('~/components/messages/pass-messages', () => mocks);
vi.mock('~/features/account/preferences/allergen-action', () => mocks);
vi.mock('~/server/shop', () => mocks);

function choice(hasAgreed: boolean): FormData {
    const data = new FormData();
    data.append('allergen', 'milk');
    data.append('allergen', 'nuts');
    if (hasAgreed) {
        data.set('consent', 'on');
    }
    return data;
}

beforeEach(() => {
    vi.resetAllMocks();
    mocks.readOwnAllergens.mockResolvedValue({
        allergens: [],
        consent: 'none',
    });
    mocks.submitAllergens.mockResolvedValue({
        allergens: [],
        consent: 'given',
    });
});

it('saves nothing without consent', async () => {
    await saveAllergensWithoutScripts(choice(false));
    expect(mocks.submitAllergens).not.toHaveBeenCalled();
    expect(mocks.goWithMessages.mock.calls[0]?.[1]).toMatchObject([
        { kind: 'error' },
    ]);
});

it('saves the ticked ones with the text that was shown', async () => {
    await saveAllergensWithoutScripts(choice(true));
    const consentText: unknown = expect.stringContaining('gezondheidsgegevens');
    expect(mocks.submitAllergens).toHaveBeenCalledExactlyOnceWith({
        allergenIds: ['milk', 'nuts'],
        consent: true,
        consentText,
    });
});

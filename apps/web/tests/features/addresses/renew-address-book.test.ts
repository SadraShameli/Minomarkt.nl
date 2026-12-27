import { beforeEach, expect, it, vi } from 'vitest';

import { renewAddressBook } from '~/features/addresses/renew-address-book';

const { forNobody, makeAddressBook } = vi.hoisted(() => ({
    forNobody: vi.fn((work: () => unknown) => work()),
    makeAddressBook: vi.fn(),
}));

vi.mock('@minomarkt/observability/caller', () => ({ forNobody }));
vi.mock('~/features/addresses/make-address-book', () => ({ makeAddressBook }));

beforeEach(() => {
    forNobody.mockClear();
    makeAddressBook.mockReset().mockResolvedValue(null);
});

it('makes the list once more for all changes during the first time', async () => {
    const first = Promise.withResolvers<null>();
    makeAddressBook.mockReturnValueOnce(first.promise);
    const running = renewAddressBook();
    await renewAddressBook();
    await renewAddressBook();
    expect(makeAddressBook).toHaveBeenCalledTimes(1);
    first.resolve(null);
    await running;
    expect(makeAddressBook).toHaveBeenCalledTimes(2);
    expect(forNobody).toHaveBeenCalledTimes(2);
});

it('goes on after a fault', async () => {
    makeAddressBook.mockRejectedValueOnce(new Error('Away'));
    await expect(renewAddressBook()).rejects.toThrow('Away');
    await renewAddressBook();
    expect(makeAddressBook).toHaveBeenCalledTimes(2);
});

import { expect, it } from 'vitest';

import { resolveAddress } from '~/features/addresses/resolve';
import {
    type AddressAnswer,
    AddressAnswerKind,
    type AddressBook,
} from '~/features/addresses/types';

import addresses from '../../../../../tests/e2e/findability/addresses.json';

const STANDARD_CATEGORY = '/product-category/uncategorized/';

type OldAddress = (typeof addresses)[number];

function pathOf(address: string): string {
    return new URL(address, 'https://shop.example.test').pathname;
}

const book: AddressBook = {
    live: new Set(
        addresses
            .filter(({ answer }) => answer === 'page')
            .map(({ address }) => pathOf(address)),
    ),
    oldNumbers: new Map(),
    redirects: new Map(
        addresses.flatMap(({ address, goesTo }) =>
            goesTo === undefined || address === STANDARD_CATEGORY
                ? []
                : [[address, goesTo]],
        ),
    ),
    removed: new Set(),
    temporary: new Set(),
    welcome: null,
};

function wantedAnswer({ answer, goesTo }: OldAddress): AddressAnswer {
    if (goesTo !== undefined) {
        return {
            address: goesTo,
            isTemporary: false,
            kind: AddressAnswerKind.Moved,
        };
    }
    return {
        kind:
            answer === 'page' ? AddressAnswerKind.Page : AddressAnswerKind.Gone,
    };
}

it.each(addresses)('$address is answered at once', (old) => {
    expect(resolveAddress(old.address, book)).toEqual(wantedAnswer(old));
});

it.each(addresses.filter(({ goesTo }) => goesTo !== undefined))(
    '$address without a slash still takes one step',
    (old) => {
        expect(resolveAddress(old.address.slice(0, -1), book)).toEqual(
            wantedAnswer(old),
        );
    },
);

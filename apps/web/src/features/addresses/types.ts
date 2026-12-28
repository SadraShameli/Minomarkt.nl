import type { CartDays } from '@minomarkt/shared/cart-days';

import type { LocalPaths } from '~/lib/page-paths';

import type { PageReads } from './page-reads';

export const AddressAnswerKind = {
    Page: 'page',
    Moved: 'moved',
    Gone: 'gone',
    Untouched: 'untouched',
} as const;

export type AddressAnswerKind =
    (typeof AddressAnswerKind)[keyof typeof AddressAnswerKind];

export type AddressAnswer =
    | {
          readonly kind:
              | typeof AddressAnswerKind.Gone
              | typeof AddressAnswerKind.Page
              | typeof AddressAnswerKind.Untouched;
      }
    | {
          readonly address: string;
          readonly kind: typeof AddressAnswerKind.Moved;
      };

export interface WelcomePage {
    readonly address: string;
    readonly days: CartDays;
}

export interface AddressBook {
    readonly dutch: ReadonlyMap<string, string>;
    readonly live: ReadonlySet<string>;
    readonly local: ReadonlyMap<string, LocalPaths>;
    readonly reads: ReadonlyMap<string, PageReads>;
    readonly welcome: WelcomePage | null;
}

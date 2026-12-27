import type { CartDays } from '@minomarkt/shared/cart-days';
import type { Locale } from '@minomarkt/shared/values/locale';

export const AddressAnswerKind = {
    Page: 'page',
    Moved: 'moved',
    Gone: 'gone',
    Removed: 'removed',
    Untouched: 'untouched',
} as const;

export type AddressAnswerKind =
    (typeof AddressAnswerKind)[keyof typeof AddressAnswerKind];

export type AddressAnswer =
    | {
          readonly kind:
              | typeof AddressAnswerKind.Gone
              | typeof AddressAnswerKind.Page
              | typeof AddressAnswerKind.Removed
              | typeof AddressAnswerKind.Untouched;
      }
    | {
          readonly address: string;
          readonly isTemporary: boolean;
          readonly kind: typeof AddressAnswerKind.Moved;
      };

export interface WelcomePage {
    readonly address: string;
    readonly days: CartDays;
}

export type LocalPaths = Readonly<Partial<Record<Locale, string>>>;

export interface AddressBook {
    readonly dutch: ReadonlyMap<string, string>;
    readonly live: ReadonlySet<string>;
    readonly local: ReadonlyMap<string, LocalPaths>;
    readonly redirects: ReadonlyMap<string, string | null>;
    readonly removed: ReadonlySet<string>;
    readonly temporary: ReadonlySet<string>;
    readonly welcome: WelcomePage | null;
}

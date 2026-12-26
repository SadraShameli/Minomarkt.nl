import type { FaultTexts } from './schema';

export const AddressResult = {
    Done: 'done',
    Faults: 'faults',
    OtherCustomer: 'other-customer',
    Refused: 'refused',
    SignedOut: 'signed-out',
} as const;

export type AddressResult = (typeof AddressResult)[keyof typeof AddressResult];

export type AddressAnswer =
    | {
          readonly result: typeof AddressResult.Faults;
          readonly texts: FaultTexts;
      }
    | {
          readonly result: Exclude<
              AddressResult,
              typeof AddressResult.Faults
          >;
      };

export const ADDRESS_REMOVED = 'Adres verwijderd.';
export const ADDRESS_SAVED = 'Adres opgeslagen.';
export const DEFAULT_CHANGED = 'Standaardadres bijgewerkt.';

export const OTHER_CUSTOMER =
    'Je bent intussen met een ander account ingelogd. Er is niets opgeslagen.';

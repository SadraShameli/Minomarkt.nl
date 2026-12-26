import type { Id } from '@minomarkt/shared/shapes/basics';

import { accountAddress, AccountSection } from '../frame/sections';

const FORM_PARAMETER = 'bewerk';
const NEW_ADDRESS = 'nieuw';

export const ADDRESS_BOOK = accountAddress(AccountSection.Addresses);

export interface OpenForm {
    readonly addressId: Id | null;
}

export function formAddress({ addressId }: OpenForm): string {
    const parameters = new URLSearchParams({
        [FORM_PARAMETER]: addressId ?? NEW_ADDRESS,
    });
    return `${ADDRESS_BOOK}?${parameters}`;
}

export function askedForm(
    params: Readonly<Record<string, string | string[] | undefined>>,
): OpenForm | null {
    const asked = params[FORM_PARAMETER];
    if (typeof asked !== 'string' || asked === '') {
        return null;
    }
    return { addressId: asked === NEW_ADDRESS ? null : asked };
}

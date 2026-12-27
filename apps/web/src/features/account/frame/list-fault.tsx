import { ButtonLink } from '~/components/page/button-link';
import { GENERAL_FAULT } from '~/components/problem-text/general';

import { ACCOUNT_TEXT } from './account-frame';

export function AccountListFault({ address }: { readonly address: string }) {
    return (
        <>
            <p className={ACCOUNT_TEXT} role="alert">
                {GENERAL_FAULT}
            </p>
            <ButtonLink
                as="a"
                className="mt-space-20-24"
                href={address}
                variant="dark"
            >
                Probeer opnieuw
            </ButtonLink>
        </>
    );
}

import { ButtonLink } from '~/components/page/button-link';
import { List } from '~/components/page/list';
import { GENERAL_FAULT } from '~/components/problem-text/general';

import { ACCOUNT_TEXT } from './account-frame';

interface AccountListFaultProps {
    readonly address: string;
    readonly className?: string;
}

export function AccountListFault({
    address,
    className,
}: AccountListFaultProps) {
    return (
        <List className={className} hasFailed>
            <p className={ACCOUNT_TEXT} role="alert">
                {GENERAL_FAULT}
            </p>
            <ButtonLink
                as="a"
                className="mt-space-24"
                href={address}
                variant="dark"
            >
                Probeer opnieuw
            </ButtonLink>
        </List>
    );
}

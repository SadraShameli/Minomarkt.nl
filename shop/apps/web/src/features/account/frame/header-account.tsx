'use client';

import Link from 'next/link';

import { Icon, IconName } from '~/components/icons';
import { buttonVariants } from '~/components/ui/button';
import { useVisitor } from '~/features/menu';
import { cn } from '~/lib/utils';

import { accountAddress, AccountSection } from './sections';

export function HeaderAccount() {
    const { isSignedIn } = useVisitor();

    return (
        <Link
            aria-label={isSignedIn ? 'Account' : 'Inloggen'}
            className={cn(
                buttonVariants({ size: 'icon-sm', variant: 'ghost' }),
                'focus-visible:rounded-pill max-navigation:hidden',
            )}
            href={accountAddress(AccountSection.Overview)}
        >
            <Icon name={IconName.User} />
        </Link>
    );
}

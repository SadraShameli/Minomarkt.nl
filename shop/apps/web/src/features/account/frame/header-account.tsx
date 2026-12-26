'use client';

import { useVisitor } from '~/features/menu';

export function HeaderAccount() {
    return useVisitor().isSignedIn ? 'Account' : 'Inloggen';
}

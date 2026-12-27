import type { ReactNode } from 'react';

import { useStaff } from './use-staff.ts';

interface OwnerOnlyProps {
    readonly children: ReactNode;
    readonly instead?: ReactNode;
}

export function OwnerOnly({ children, instead = null }: OwnerOnlyProps) {
    const { isOwner, isPending } = useStaff();
    if (isPending) {
        return null;
    }
    return isOwner ? children : instead;
}

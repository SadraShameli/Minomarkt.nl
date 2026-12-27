import { StatusBadge } from '@medusajs/ui';
import type { RequestForStaff } from '@minomarkt/shared/shapes/requests';
import { SignupState } from '@minomarkt/shared/values/requests';
import { useTranslation } from 'react-i18next';

import { statusOf } from './read.ts';

const COLORS: Readonly<Record<string, 'blue' | 'green' | 'grey' | 'orange'>> = {
    closed: 'grey',
    open: 'orange',
    [SignupState.Accepted]: 'green',
    [SignupState.Cancelled]: 'grey',
    [SignupState.Confirming]: 'blue',
    [SignupState.Failed]: 'orange',
    [SignupState.Pending]: 'blue',
    [SignupState.Processing]: 'blue',
};

export function RequestStatus({
    request,
}: {
    readonly request: RequestForStaff;
}) {
    const { t } = useTranslation('requests');
    const status = statusOf(request);
    return status === null ? null : (
        <StatusBadge color={COLORS[status] ?? 'grey'}>
            {t(`status.${status}`)}
        </StatusBadge>
    );
}

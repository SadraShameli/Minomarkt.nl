import { StatusBadge } from '@medusajs/ui';
import { JobState } from '@minomarkt/shared/values/order';
import { useTranslation } from 'react-i18next';

const COLORS = {
    [JobState.Held]: 'grey',
    [JobState.Queued]: 'grey',
    [JobState.Claimed]: 'blue',
    [JobState.Submitting]: 'blue',
    [JobState.Submitted]: 'green',
    [JobState.Failed]: 'orange',
    [JobState.Uncertain]: 'orange',
    [JobState.Cancelled]: 'grey',
} as const satisfies Readonly<Record<JobState, string>>;

export function JobBadge({ state }: { readonly state: JobState }) {
    const { t } = useTranslation('printing');
    return (
        <StatusBadge color={COLORS[state]}>
            {t(`states.${state}`)}
        </StatusBadge>
    );
}

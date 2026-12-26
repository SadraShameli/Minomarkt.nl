import { Badge, StatusBadge } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

import { CouponState } from '../../../workflows/customers/coupon-state.ts';
import type { CouponForStaff } from './read-coupons.ts';

const COLORS = {
    [CouponState.Active]: 'green',
    [CouponState.Planned]: 'blue',
    [CouponState.Expired]: 'grey',
    [CouponState.LimitReached]: 'orange',
    [CouponState.Off]: 'grey',
} as const satisfies Readonly<Record<CouponState, string>>;

export function CouponStateBadge({
    isWelcomeNow,
    state,
}: Pick<CouponForStaff, 'isWelcomeNow' | 'state'>) {
    const { t } = useTranslation('coupons');
    return (
        <span className="flex flex-wrap items-center gap-2">
            <StatusBadge color={COLORS[state]}>
                {t(`states.${state}`)}
            </StatusBadge>
            {isWelcomeNow && <Badge size="2xsmall">{t('welcome')}</Badge>}
        </span>
    );
}

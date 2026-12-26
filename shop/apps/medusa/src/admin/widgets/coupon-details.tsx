import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminPromotion,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { Button, StatusBadge, Text, toast } from '@medusajs/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';

import { CouponState } from '../../workflows/customers/coupon-state.ts';
import { OwnerOnly } from '../components/access/owner-only.tsx';
import { useConfirmedAction } from '../components/access/use-confirmed-action.tsx';
import { CouponDrawer } from '../components/coupons/form.tsx';
import { STATE_COLORS } from '../components/coupons/state-colors.ts';
import { Block, Fault, Line, Row } from '../components/customers/block.tsx';
import { dateText } from '../components/customers/texts.ts';
import {
    couponAddress,
    COUPONS_KEY,
    type OpenedCoupon,
    useCoupon,
} from '../lib/coupons/api.ts';

const LIST = '/promotions';
const WELCOME_SETTINGS = '/settings/winkel/welcome';

function CouponActions({ coupon }: { readonly coupon: OpenedCoupon }) {
    const { t } = useTranslation('customers');
    const client = useQueryClient();
    const navigate = useNavigate();
    const { isRunning, run } = useConfirmedAction();
    const address = couponAddress(coupon.id);
    const isOff = coupon.state === CouponState.Off;

    async function act(
        name: 'delete' | 'start' | 'stop',
        action: Pick<Parameters<typeof run>[0], 'address' | 'body' | 'method'>,
    ): Promise<void> {
        const outcome = await run({
            ...action,
            confirmText: t(`coupons.${name}.confirm`),
            title: t(`coupons.${name}.question`),
        });
        if (!outcome.isDone) {
            return;
        }
        toast.success(t(`coupons.${name}.done`));
        if (name === 'delete') {
            void navigate(LIST);
        }
        await client.invalidateQueries({ queryKey: COUPONS_KEY });
    }

    return (
        <div className="flex flex-wrap gap-2 px-6 py-4">
            <CouponDrawer coupon={coupon} key={JSON.stringify(coupon.coupon)}>
                <Button size="small" variant="secondary">
                    {t('coupons.change')}
                </Button>
            </CouponDrawer>
            {isOff && (
                <Button
                    isLoading={isRunning}
                    onClick={() =>
                        void act('start', {
                            address,
                            body: { coupon: coupon.coupon, switchOn: true },
                        })
                    }
                    size="small"
                    variant="secondary"
                >
                    {t('coupons.start.button')}
                </Button>
            )}
            {!isOff && !coupon.isWelcomeNow && (
                <Button
                    isLoading={isRunning}
                    onClick={() =>
                        void act('stop', { address: `${address}/stop` })
                    }
                    size="small"
                    variant="secondary"
                >
                    {t('coupons.stop.button')}
                </Button>
            )}
            {!coupon.isUsed && !coupon.isWelcomeNow && (
                <Button
                    isLoading={isRunning}
                    onClick={() =>
                        void act('delete', { address, method: 'DELETE' })
                    }
                    size="small"
                    variant="secondary"
                >
                    {t('coupons.delete.button')}
                </Button>
            )}
        </div>
    );
}

function Details({ id }: { readonly id: string }) {
    const { t } = useTranslation('customers');
    const { data, isError, isPending, refetch } = useCoupon(id);
    if (isPending || isError || data === null) {
        return (
            <Block title={t('coupons.one')}>
                {isError ? (
                    <Fault onRetry={() => void refetch()} />
                ) : (
                    <Line>
                        {isPending ? t('loading') : t('coupons.gone')}
                    </Line>
                )}
            </Block>
        );
    }
    const { conditions, coupon, discount, isWelcomeNow, madeAt, state } = data;
    return (
        <Block
            extra={
                <StatusBadge color={STATE_COLORS[state]}>
                    {t(`coupons.states.${state}`)}
                </StatusBadge>
            }
            title={coupon.code}
        >
            {isWelcomeNow && (
                <Text className="px-6 py-4" size="small">
                    {t('coupons.welcomeNow')}{' '}
                    <Link to={WELCOME_SETTINGS}>
                        {t('coupons.toWelcomeSettings')}
                    </Link>
                </Text>
            )}
            <dl className="divide-y">
                <Row label={t('coupons.columns.discount')}>{discount}</Row>
                <Row label={t('coupons.columns.conditions')}>
                    {conditions.length === 0 ? (
                        t('coupons.noConditions')
                    ) : (
                        <ul className="flex flex-col gap-y-1">
                            {conditions.map((condition) => (
                                <li key={condition}>{condition}</li>
                            ))}
                        </ul>
                    )}
                </Row>
                <Row label={t('coupons.columns.madeAt')}>
                    {dateText(madeAt)}
                </Row>
                {coupon.isWelcome && (
                    <Row label={t('coupons.welcome')}>{t('coupons.yes')}</Row>
                )}
                {coupon.note !== '' && (
                    <Row label={t('coupons.fields.note')}>{coupon.note}</Row>
                )}
            </dl>
            <CouponActions coupon={data} />
        </Block>
    );
}

export default function CouponDetails({
    data: { id },
}: DetailWidgetProps<AdminPromotion>) {
    return (
        <OwnerOnly>
            <Details id={id} />
        </OwnerOnly>
    );
}

export const config = defineWidgetConfig({
    id: 'coupon-details',
    zone: 'promotion.details',
});

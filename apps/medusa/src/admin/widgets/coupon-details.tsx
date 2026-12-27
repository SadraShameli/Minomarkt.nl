import { defineWidgetConfig } from '@medusajs/admin-sdk';
import { SectionRow } from '@medusajs/dashboard/components';
import type {
    AdminPromotion,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { Button, Container, Heading, Text, toast } from '@medusajs/ui';
import { dateText, dayText } from '@minomarkt/emails/lib/dutch';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';

import { CouponWork } from '~/workflows/customers/coupon-input';
import { CouponState } from '~/workflows/customers/coupon-state';

import { OwnerOnly } from '../components/access/owner-only.tsx';
import {
    type ConfirmedAction,
    useConfirmedAction,
} from '../components/access/use-confirmed-action.tsx';
import { CouponDrawer } from '../components/coupons/form.tsx';
import {
    addressOf,
    COUPONS_KEY,
    type OpenedCoupon,
    readCoupon,
} from '../components/coupons/read-coupons.ts';
import { CouponStateBadge } from '../components/coupons/state-badge.tsx';

const WELCOME_SETTINGS = '/settings/winkel/welcome';

function Actions({
    coupon,
    onChange,
}: {
    readonly coupon: OpenedCoupon;
    readonly onChange: () => void;
}) {
    const { t } = useTranslation('coupons');
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { isRunning, run } = useConfirmedAction();
    const address = addressOf(coupon.id);

    async function act(
        action: ConfirmedAction,
        done: string,
    ): Promise<boolean> {
        const { isDone } = await run(action);
        if (isDone) {
            toast.success(done);
        }
        return isDone;
    }

    async function refresh(): Promise<void> {
        await queryClient.invalidateQueries({ queryKey: COUPONS_KEY });
    }

    async function stop(): Promise<void> {
        await act(
            {
                address,
                body: { work: CouponWork.Stop },
                title: t('questions.stop'),
            },
            t('done.stopped'),
        );
        await refresh();
    }

    async function switchOn(): Promise<void> {
        await act(
            {
                address,
                body: {
                    coupon: coupon.coupon,
                    seen: coupon.savedState,
                    switchOn: true,
                    work: CouponWork.Change,
                },
                title: t('questions.switchOn'),
            },
            t('done.switchedOn'),
        );
        await refresh();
    }

    async function remove(): Promise<void> {
        const isGone = await act(
            {
                address,
                body: { work: CouponWork.Delete },
                title: t('questions.delete'),
            },
            t('done.deleted'),
        );
        if (isGone) {
            await queryClient.invalidateQueries({
                queryKey: COUPONS_KEY,
                refetchType: 'none',
            });
            await navigate('/promotions');
        }
    }

    return (
        <div className="flex flex-wrap gap-2">
            <Button
                disabled={isRunning}
                onClick={onChange}
                size="small"
                variant="secondary"
            >
                {t('actions.change')}
            </Button>
            {coupon.state === CouponState.Off ? (
                <Button
                    disabled={isRunning}
                    onClick={() => void switchOn()}
                    size="small"
                    variant="secondary"
                >
                    {t('actions.switchOn')}
                </Button>
            ) : (
                <Button
                    disabled={isRunning || coupon.isWelcomeNow}
                    onClick={() => void stop()}
                    size="small"
                    variant="secondary"
                >
                    {t('actions.stop')}
                </Button>
            )}
            {!coupon.isUsed && !coupon.isWelcomeNow && (
                <Button
                    disabled={isRunning}
                    onClick={() => void remove()}
                    size="small"
                    variant="secondary"
                >
                    {t('actions.delete')}
                </Button>
            )}
        </div>
    );
}

function Details({ id }: { readonly id: string }) {
    const { t } = useTranslation('coupons');
    const [isChanging, setIsChanging] = useState(false);
    const {
        data: coupon,
        isError,
        refetch,
    } = useQuery({
        queryFn: () => readCoupon(id, 1),
        queryKey: [...COUPONS_KEY, id, 1],
    });

    if (isError) {
        return (
            <Container className="flex flex-col items-start gap-y-4">
                <Text>{t('failed')}</Text>
                <Button onClick={() => void refetch()} variant="secondary">
                    {t('retry')}
                </Button>
            </Container>
        );
    }
    if (coupon === undefined) {
        return null;
    }
    const { conditions, endsOn, note, startsOn, code } = coupon.coupon;
    const limit = conditions.timesInTotal;
    return (
        <Container className="flex flex-col p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                <div className="flex flex-wrap items-center gap-3">
                    <Heading>{t('details.title', { code })}</Heading>
                    <CouponStateBadge {...coupon} />
                </div>
                <Actions coupon={coupon} onChange={() => setIsChanging(true)} />
            </div>
            {coupon.isWelcomeNow && (
                <div className="flex flex-col items-start gap-y-2 px-6 pb-4">
                    <Text size="small">{t('details.welcomeStays')}</Text>
                    <Button asChild size="small" variant="secondary">
                        <Link to={WELCOME_SETTINGS}>
                            {t('details.welcomeSettings')}
                        </Link>
                    </Button>
                </div>
            )}
            <SectionRow title={t('columns.discount')} value={coupon.discount} />
            <SectionRow
                title={t('columns.used')}
                value={
                    limit === null
                        ? String(coupon.used)
                        : t('usedOf', { limit, used: coupon.used })
                }
            />
            <SectionRow
                title={t('columns.conditions')}
                value={coupon.conditions.join('\n') || null}
            />
            <SectionRow
                title={t('details.startsOn')}
                value={startsOn && dayText(startsOn)}
            />
            <SectionRow
                title={t('columns.lastDay')}
                value={endsOn && dayText(endsOn)}
            />
            <SectionRow
                title={t('columns.madeAt')}
                value={dateText(coupon.madeAt)}
            />
            <SectionRow title={t('details.note')} value={note || null} />
            <CouponDrawer
                coupon={coupon}
                isOpen={isChanging}
                onClose={() => setIsChanging(false)}
                onSaved={() => setIsChanging(false)}
            />
        </Container>
    );
}

export default function CouponDetails({
    data: { id },
}: DetailWidgetProps<AdminPromotion>) {
    const { t } = useTranslation('coupons');
    return (
        <OwnerOnly
            instead={
                <Container>
                    <Text>{t('ownerOnly')}</Text>
                </Container>
            }
        >
            <Details id={id} />
        </OwnerOnly>
    );
}

export const config = defineWidgetConfig({
    id: 'coupon-details',
    zone: 'promotion.details',
});

import { Button, StatusBadge, Text, toast } from '@medusajs/ui';
import { momentText } from '@minomarkt/emails/lib/dutch';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { readFromShop } from '~/admin/components/access/read-shop';
import type { Refuse } from '~/admin/components/access/use-confirmed-action';
import { type ASKS_AGAIN, LIVE_QUERY } from '~/admin/lib/fresh';
import {
    Availability,
    type AvailabilityItem,
    AvailabilityState,
} from '~/workflows/catalogue/availability';

import { CATALOGUE_KEY, useCatalogueSave } from './catalogue-client.ts';

const ADDRESS = '/admin/shop/availability';

export function useAvailability(
    question: { readonly id: string } | { readonly words: string },
    asking?: typeof ASKS_AGAIN,
) {
    return useQuery({
        placeholderData: keepPreviousData,
        queryFn: () =>
            readFromShop(
                `${ADDRESS}?${new URLSearchParams(question)}`,
                Availability,
            ),
        queryKey: [...CATALOGUE_KEY, 'availability', question],
        ...asking,
        ...LIVE_QUERY,
    });
}

export function DeliveryReminder({ address }: { readonly address: string }) {
    const { t } = useTranslation('catalogue');
    return (
        <Text size="small">
            {t('dish.stock.delivery')}
            {address !== '' && (
                <>
                    {' '}
                    <a
                        className="text-ui-fg-interactive"
                        href={address}
                        rel="noopener noreferrer"
                        target="_blank"
                    >
                        {t('dish.stock.openDelivery')}
                    </a>
                </>
            )}
        </Text>
    );
}

interface AvailabilitySwitchProps {
    readonly children?: ReactNode;
    readonly item: AvailabilityItem;
    readonly onRefused: () => void;
}

export function AvailabilitySwitch({
    children,
    item,
    onRefused,
}: AvailabilitySwitchProps) {
    const { t } = useTranslation('catalogue');
    const { isSaving, save } = useCatalogueSave();
    const { id, name, offBy, offSince, offUntil, state, stock } = item;
    const isOn = state === AvailabilityState.On;
    const isSoldOut = stock === 0;

    const refuse: Refuse = (problem, isUnanswered) => {
        const general = t('access:problems.general');
        toast.warning(
            problem === null
                ? isUnanswered
                    ? t('access:problems.no_answer')
                    : general
                : t(
                      [
                          `dish.stock.problems.${problem.code}`,
                          `access:problems.${problem.code}`,
                      ],
                      { defaultValue: general, name },
                  ),
        );
        onRefused();
    };

    async function change(wanted: AvailabilityState): Promise<void> {
        const { isSaved } = await save({
            address: ADDRESS,
            body: { id, seen: state, wanted },
            onRefused: refuse,
            title: t('form.sure'),
        });
        if (isSaved) {
            toast.success(t(`dish.stock.done.${wanted}`, { name }));
        }
    }

    return (
        <div className="flex flex-col items-start gap-y-3">
            <StatusBadge color={isOn && !isSoldOut ? 'green' : 'orange'}>
                {t(
                    isOn && isSoldOut
                        ? 'dish.stock.soldOut'
                        : `dish.stock.states.${state}`,
                )}
            </StatusBadge>
            {offSince !== null && (
                <Text className="text-ui-fg-subtle" size="small">
                    {t(
                        offBy === null
                            ? 'dish.stock.offSince'
                            : 'dish.stock.offSinceBy',
                        { moment: momentText(offSince), name: offBy },
                    )}
                </Text>
            )}
            {offUntil !== null && (
                <Text className="text-ui-fg-subtle" size="small">
                    {t('dish.stock.onAgain', { moment: momentText(offUntil) })}
                </Text>
            )}
            {isSoldOut && (
                <Text className="text-ui-fg-subtle" size="small">
                    {t('dish.stock.noneLeft')}
                </Text>
            )}
            <div
                aria-label={name}
                className="flex w-full flex-wrap gap-2"
                role="group"
            >
                {Object.values(AvailabilityState)
                    .filter((other) => other !== state)
                    .map((other) => (
                        <Button
                            className="max-md:h-11 max-md:flex-1"
                            disabled={isSaving}
                            key={other}
                            onClick={() => void change(other)}
                            size="small"
                            type="button"
                            variant="secondary"
                        >
                            {t(`dish.stock.actions.${other}`)}
                        </Button>
                    ))}
            </div>
            {!isOn && children}
        </div>
    );
}

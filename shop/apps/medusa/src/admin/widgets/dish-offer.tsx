import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type { AdminProduct, DetailWidgetProps } from '@medusajs/framework/types';
import {
    Button,
    Container,
    Heading,
    StatusBadge,
    Text,
    toast,
    usePrompt,
} from '@medusajs/ui';
import { amountText } from '@minomarkt/shared/amounts';
import { type ComponentProps, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import {
    type OfferForOwner,
    OfferState,
} from '~/workflows/catalogue/offer-shapes';
import type { DishForStaff } from '~/workflows/catalogue/read/read-dishes';
import type { Refuse } from '../components/access/use-confirmed-action.tsx';
import {
    type SaveOutcome,
    useCatalogueSave,
} from '../components/catalogue/catalogue-client.ts';
import { DishWidget } from '../components/catalogue/dish-widget.tsx';
import {
    MomentField,
    NumberField,
} from '../components/catalogue/form-fields.tsx';
import { FormSection } from '../components/catalogue/form-section.tsx';
import {
    refusalOfOffer,
    useOffersOfDish,
    wrongOfferFields,
} from '../components/catalogue/offers.ts';
import { momentText } from '../lib/moment-text.ts';

const OFFERS = '/admin/shop/offers';

const COLORS: Readonly<
    Record<
        OfferForOwner['state'],
        ComponentProps<typeof StatusBadge>['color']
    >
> = { draft: 'grey', ended: 'grey', planned: 'blue', running: 'green' };

interface OfferValues {
    readonly offer: {
        readonly ends_at: string | null;
        readonly price_cents: number | null;
        readonly starts_at: string | null;
    };
}

interface OfferFormProps {
    readonly dishId: string;
    readonly offer: OfferForOwner | null;
    readonly onSaved: () => void;
}

function useOfferSave(dishId: string) {
    const { t } = useTranslation('catalogue');
    const { isSaving, save } = useCatalogueSave();

    const explain: Refuse = (problem, isUnanswered) => {
        const refusal = refusalOfOffer(problem, dishId);
        const general = t('access:problems.general');
        if (refusal !== null) {
            toast.warning(
                t(`dish.offer.refusals.${refusal.key}`, { ...refusal }),
            );
            return;
        }
        toast.warning(
            problem === null
                ? isUnanswered
                    ? t('access:problems.no_answer')
                    : general
                : t(
                      [
                          `dish.offer.refusals.${problem.code}`,
                          `access:problems.${problem.code}`,
                      ],
                      { defaultValue: general },
                  ),
        );
    };

    return {
        isSaving,
        saveOffer: async (
            address: typeof OFFERS | `${typeof OFFERS}/${string}`,
            body: Readonly<Record<string, unknown>>,
        ): Promise<SaveOutcome> => {
            const outcome = await save({
                address,
                body,
                onRefused: explain,
                title: t('form.sure'),
            });
            return outcome.isSaved
                ? outcome
                : { ...outcome, wrong: wrongOfferFields(outcome.wrong) };
        },
    };
}

function OfferForm({ dishId, offer, onSaved }: OfferFormProps) {
    const { t } = useTranslation('catalogue');
    const { isSaving, saveOffer } = useOfferSave(dishId);
    const [seen] = useState(offer?.savedState);
    const values: OfferValues = {
        offer: {
            ends_at: offer?.endsAt ?? null,
            price_cents: offer?.offerCents ?? null,
            starts_at: offer?.startsAt ?? null,
        },
    };

    async function save(typed: OfferValues): Promise<SaveOutcome> {
        const outcome = await (offer === null
            ? saveOffer(OFFERS, { ...typed.offer, dish_id: dishId })
            : saveOffer(`${OFFERS}/${offer.id}`, {
                  ...typed.offer,
                  seen,
              }));
        if (outcome.isSaved) {
            onSaved();
        }
        return outcome;
    }

    return (
        <FormSection
            explanation={t('dish.offer.explanation')}
            isSaving={isSaving}
            onSave={save}
            title={t(offer === null ? 'dish.offer.new' : 'dish.offer.change')}
            values={values}
        >
            <NumberField isPrice name="offer.price_cents" />
            {(offer?.otherDishes.length ?? 0) === 0 && (
                <>
                    <MomentField name="offer.starts_at" />
                    <MomentField name="offer.ends_at" />
                </>
            )}
        </FormSection>
    );
}

function daysOf({
    endsAt,
    startsAt,
}: OfferForOwner): readonly [string, Readonly<Record<string, string>>] {
    if (startsAt !== null && endsAt !== null) {
        return [
            'dish.offer.fromUntil',
            { end: momentText(endsAt), start: momentText(startsAt) },
        ];
    }
    if (startsAt !== null) {
        return ['dish.offer.from', { start: momentText(startsAt) }];
    }
    return endsAt === null
        ? ['dish.offer.always', {}]
        : ['dish.offer.until', { end: momentText(endsAt) }];
}

function OfferRow({
    offer,
    onChange,
}: {
    readonly offer: OfferForOwner;
    readonly onChange: () => void;
}) {
    const { t } = useTranslation('catalogue');
    const { isSaving, save } = useCatalogueSave();
    const prompt = usePrompt();
    const { listId, offerCents, otherDishes, priceCents, state } = offer;

    async function stop(): Promise<void> {
        const isSure = await prompt({
            cancelText: t('access:confirm.cancel'),
            confirmText: t('dish.offer.stop'),
            description: t('dish.offer.stopQuestion'),
            title: t('form.sure'),
            variant: 'confirmation',
        });
        if (!isSure) {
            return;
        }
        const { isSaved } = await save({
            address: `${OFFERS}/${offer.id}`,
            method: 'DELETE',
            title: t('form.sure'),
        });
        if (isSaved) {
            toast.success(t('dish.offer.stopped'));
        }
    }

    return (
        <li className="flex flex-col gap-y-2 px-6 py-4">
            <div className="flex flex-wrap items-center gap-2">
                <Text weight="plus">{amountText(offerCents)}</Text>
                {priceCents !== null && (
                    <Text className="text-ui-fg-subtle" size="small">
                        {t('dish.offer.insteadOf', {
                            price: amountText(priceCents),
                        })}
                    </Text>
                )}
                <StatusBadge color={COLORS[state]}>
                    {t(`dish.offer.states.${state}`)}
                </StatusBadge>
            </div>
            <Text size="small">{t(...daysOf(offer))}</Text>
            <Text size="small">
                {t('dish.offer.was')}{' '}
                <span>
                    {offer.wasCents === null
                        ? t(`offerList.noWas.${offer.whyNoWasPrice}`)
                        : amountText(offer.wasCents)}
                </span>
            </Text>
            {otherDishes.length > 0 && (
                <Text size="small">
                    {t('dish.offer.shared', {
                        names: otherDishes.map(({ name }) => name).join(', '),
                    })}{' '}
                    <Link
                        className="text-ui-fg-interactive"
                        to={`/price-lists/${listId}`}
                    >
                        {t('dish.offer.openList')}
                    </Link>
                </Text>
            )}
            <div className="flex flex-wrap gap-2">
                <Button
                    disabled={isSaving}
                    onClick={onChange}
                    size="small"
                    variant="secondary"
                >
                    {t('dish.offer.change')}
                </Button>
                <Button
                    isLoading={isSaving}
                    onClick={() => void stop()}
                    size="small"
                    variant="secondary"
                >
                    {t('dish.offer.stop')}
                </Button>
            </div>
        </li>
    );
}

function DishOffers({ dish: { dish, id } }: { readonly dish: DishForStaff }) {
    const { t } = useTranslation('catalogue');
    const { data, isError, refetch } = useOffersOfDish(id);
    const [openForm, setOpenForm] = useState<string | null>(null);
    const offers =
        data?.filter(({ state }) => state !== OfferState.Ended) ?? [];
    const changing = offers.find((offer) => offer.id === openForm) ?? null;
    const hasPrice = dish.price_cents !== null;

    return (
        <div className="flex flex-col gap-y-3">
            <Container className="divide-y p-0">
                <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4">
                    <Heading level="h2">{t('dish.offer.title')}</Heading>
                    {data !== undefined && hasPrice && (
                        <Button
                            onClick={() =>
                                setOpenForm(openForm === 'new' ? null : 'new')
                            }
                            size="small"
                            variant="secondary"
                        >
                            {t(
                                openForm === 'new'
                                    ? 'dish.offer.close'
                                    : 'dish.offer.new',
                            )}
                        </Button>
                    )}
                </div>
                {isError && (
                    <div className="flex flex-col items-start gap-y-4 px-6 py-4">
                        <Text size="small">{t('form.failed')}</Text>
                        <Button
                            onClick={() => void refetch()}
                            size="small"
                            variant="secondary"
                        >
                            {t('dish.retry')}
                        </Button>
                    </div>
                )}
                {data !== undefined && offers.length === 0 && (
                    <Text className="text-ui-fg-subtle px-6 py-4" size="small">
                        {t(
                            hasPrice
                                ? 'dish.offer.none'
                                : 'dish.offer.priceFirst',
                        )}
                    </Text>
                )}
                {offers.length > 0 && (
                    <ul className="divide-y">
                        {offers.map((offer) => (
                            <OfferRow
                                key={offer.id}
                                offer={offer}
                                onChange={() =>
                                    setOpenForm(
                                        openForm === offer.id
                                            ? null
                                            : offer.id,
                                    )
                                }
                            />
                        ))}
                    </ul>
                )}
            </Container>
            {(openForm === 'new' || changing !== null) && (
                <OfferForm
                    dishId={id}
                    key={openForm}
                    offer={changing}
                    onSaved={() => setOpenForm(null)}
                />
            )}
        </div>
    );
}

export default function DishOffer({ data }: DetailWidgetProps<AdminProduct>) {
    const { t } = useTranslation('catalogue');
    return (
        <DishWidget product={data} title={t('dish.offer.title')}>
            {(dish) => <DishOffers dish={dish} />}
        </DishWidget>
    );
}

export const config = defineWidgetConfig({
    id: 'dish-offer',
    zone: 'product.details',
});

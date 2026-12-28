'use client';

import { dayWithoutYearText } from '@minomarkt/shared/format';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Day } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { PickupForCart } from '@minomarkt/shared/shapes/checkout';
import { Calendar, Clock, type LucideIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type ComponentProps, type ReactNode, useState } from 'react';

import { FormField } from '~/components/form-fields';
import { PlainLink } from '~/components/page/plain-link';
import {
    CheckoutField,
    checkoutProblemTexts,
} from '~/components/problem-text/checkout';
import { useShopWords } from '~/components/problem-text/shop-words';
import { Textarea } from '~/components/ui/textarea';
import { pickupClockText } from '~/lib/dutch';
import { unbroken } from '~/lib/unbroken';

import { CheckoutSection } from './checkout-parts';
import { DayTiles } from './day-tiles';
import { isStillFree, timeAt, timeForDay } from './fresh-times';
import { fieldId } from './schema';
import { CheckoutPart } from './steps-done';
import { TimeSelect } from './time-select';

const NOTE_ID = fieldId(CheckoutField.Note);

const NOTE =
    'mb-space-16-20 flex gap-space-11-12 rounded-corner-19-22 bg-primary-100 px-space-16-20 py-space-14-16 leading-[1.4] font-medium focus-visible:field-focus [&>svg]:size-size-22-24 [&>svg]:shrink-0';

interface PickupPartProps {
    readonly chosen: ChosenTime | null;
    readonly className?: string;
    readonly contactUrl: string;
    readonly note: Omit<ComponentProps<typeof Textarea>, 'id'>;
    readonly noteFault: string | null;
    readonly onChoose: (time: ChosenTime | null) => void;
    readonly pickup: PickupForCart;
    readonly preorder: CartView['preorder'];
    readonly timeBefore: ChosenTime | null;
    readonly timeFault: string | null;
}

function PickupNote({
    children,
    icon: Icon,
}: {
    readonly children: ReactNode;
    readonly icon: LucideIcon;
}) {
    return (
        <p
            className={NOTE}
            id={fieldId(CheckoutField.Pickup)}
            tabIndex={-1}
        >
            <Icon />
            <span>{children}</span>
        </p>
    );
}

function ReasonOfNoTimes({
    contactUrl,
    problem,
}: Pick<PickupForCart, 'problem'> & Pick<PickupPartProps, 'contactUrl'>) {
    const t = useTranslations('checkout.pickup');
    const words = useShopWords();

    if (problem === null || problem.code === ProblemCode.NoTimeLeft) {
        return (
            <PickupNote icon={Clock}>
                {t.rich('noTimes', {
                    link: (linked) => (
                        <PlainLink
                            className="link-line-always font-bold"
                            href={contactUrl}
                        >
                            {linked}
                        </PlainLink>
                    ),
                })}
            </PickupNote>
        );
    }
    return (
        <PickupNote icon={Calendar}>
            {checkoutProblemTexts(problem, words)?.map(({ text }) => text)}
        </PickupNote>
    );
}

function MomentChoice({
    chosen,
    onChoose,
    pickup: { days },
    timeBefore,
    timeFault,
}: Pick<
    PickupPartProps,
    'chosen' | 'onChoose' | 'pickup' | 'timeBefore' | 'timeFault'
>) {
    const t = useTranslations('checkout.pickup');
    const locale = useLocale();
    const [pressed, setPressed] = useState<Day | null>(null);
    const shown =
        days.find(({ day }) => day === pressed) ??
        days.find(({ day }) => day === chosen?.day) ??
        days[0];
    const isGone = chosen !== null && !isStillFree(days, chosen);
    const fault = isGone
        ? t('gone', { time: pickupClockText(chosen, locale) })
        : timeFault;

    return (
        <>
            <DayTiles
                chosen={shown?.day ?? null}
                days={days.map(({ day }) => day)}
                onChoose={(day) => {
                    setPressed(day);
                    onChoose(timeForDay(days, day, chosen));
                }}
            />
            <TimeSelect
                chosen={isGone ? null : (chosen?.start ?? null)}
                fault={fault}
                onChoose={(start) => {
                    if (shown) {
                        onChoose(timeAt(days, shown.day, start));
                    }
                }}
                times={shown?.times ?? []}
            />
            <div role="status">
                {timeBefore && chosen && (
                    <p className={NOTE}>
                        <Clock />
                        <span>
                            {t('moved', {
                                before: pickupClockText(timeBefore, locale),
                                day: dayWithoutYearText(chosen.day, locale),
                                time: pickupClockText(chosen, locale),
                            })}
                        </span>
                    </p>
                )}
            </div>
        </>
    );
}

export function PickupPart({
    chosen,
    className,
    contactUrl,
    note,
    noteFault,
    onChoose,
    pickup,
    preorder,
    timeBefore,
    timeFault,
}: PickupPartProps) {
    const t = useTranslations('checkout.pickup');
    const locale = useLocale();

    return (
        <CheckoutSection
            className={className}
            part={CheckoutPart.Pickup}
            title={t('title')}
        >
            {pickup.days.length === 0 || pickup.problem !== null ? (
                <ReasonOfNoTimes
                    contactUrl={contactUrl}
                    problem={pickup.problem}
                />
            ) : (
                <>
                    {preorder !== null && (
                        <PickupNote icon={Calendar}>
                            {unbroken(
                                t('preorder', {
                                    day: dayWithoutYearText(
                                        preorder.day,
                                        locale,
                                    ),
                                }),
                            )}
                        </PickupNote>
                    )}
                    <MomentChoice
                        chosen={chosen}
                        onChoose={onChoose}
                        pickup={pickup}
                        timeBefore={timeBefore}
                        timeFault={timeFault}
                    />
                </>
            )}
            <FormField error={noteFault} label={t('note')}>
                <Textarea
                    placeholder={t('noteExample')}
                    {...note}
                    className="min-h-size-96-112"
                    id={NOTE_ID}
                />
            </FormField>
        </CheckoutSection>
    );
}

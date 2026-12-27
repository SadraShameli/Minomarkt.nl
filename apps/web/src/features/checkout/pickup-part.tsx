'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Day } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import type { PickupForCart } from '@minomarkt/shared/shapes/checkout';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { format, parseISO } from 'date-fns';
import { nl } from 'date-fns/locale';
import { type ComponentProps, type ReactNode, useState } from 'react';

import { Icon, IconName } from '~/components/icons';
import {
    CheckoutField,
    checkoutProblemTexts,
} from '~/components/problem-text/checkout';
import { Field, FieldError, FieldLabel } from '~/components/ui/field';
import { Textarea } from '~/components/ui/textarea';
import { unbroken } from '~/lib/unbroken';

import { CheckoutSection } from './checkout-parts';
import { DayTiles } from './day-tiles';
import { faultId, fieldId } from './field-id';
import { isStillFree, timeAt, timeForDay } from './fresh-times';
import { CheckoutPart } from './steps-done';
import { TimeSelect } from './time-select';

const NOTE_ID = fieldId(CheckoutField.Note);
const NOTE_FAULT_ID = faultId(CheckoutField.Note);

interface PickupPartProps {
    readonly chosen: ChosenTime | null;
    readonly className?: string;
    readonly contactUrl: string;
    readonly note: Omit<ComponentProps<typeof Textarea>, 'id'>;
    readonly noteFault: string | null;
    readonly onChoose: (time: ChosenTime | null) => void;
    readonly pickup: PickupForCart;
    readonly preorder: CartView['preorder'];
    readonly timeFault: string | null;
}

function PickupNote({
    children,
    icon,
}: {
    readonly children: ReactNode;
    readonly icon: IconName;
}) {
    return (
        <p
            className="mb-space-16-20 flex gap-space-11-12 rounded-corner-19-22 bg-primary-100 px-space-16-20 py-space-14-16 leading-[1.4] font-medium focus-visible:field-focus [&>svg]:size-size-22-24 [&>svg]:shrink-0"
            id={fieldId(CheckoutField.Pickup)}
            tabIndex={-1}
        >
            <Icon name={icon} />
            <span>{children}</span>
        </p>
    );
}

function ReasonOfNoTimes({
    contactUrl,
    problem,
}: Pick<PickupForCart, 'problem'> & Pick<PickupPartProps, 'contactUrl'>) {
    if (problem === null || problem.code === ProblemCode.NoTimeLeft) {
        return (
            <PickupNote icon={IconName.Clock}>
                Er zijn nu geen afhaaltijden.{' '}
                <a className="link-line-always font-bold" href={contactUrl}>
                    Neem contact met ons op.
                </a>
            </PickupNote>
        );
    }
    return (
        <PickupNote icon={IconName.Calendar}>
            {checkoutProblemTexts(problem)?.map(({ text }) => text)}
        </PickupNote>
    );
}

function preorderText({ day }: NonNullable<CartView['preorder']>): string {
    const name = format(parseISO(day), 'EEEE d MMMM', { locale: nl });
    return unbroken(
        `Je bestelling bevat een voorbestelling. Afhalen kan alleen op ${name}.`,
    );
}

function goneText({ end, start }: ChosenTime): string {
    return `Je afhaalmoment van ${start}–${end} is niet meer beschikbaar. Kies een ander tijdstip.`;
}

function MomentChoice({
    chosen,
    onChoose,
    pickup: { days },
    timeFault,
}: Pick<PickupPartProps, 'chosen' | 'onChoose' | 'pickup' | 'timeFault'>) {
    const [pressed, setPressed] = useState<Day | null>(null);
    const shown =
        days.find(({ day }) => day === pressed) ??
        days.find(({ day }) => day === chosen?.day) ??
        days[0];
    const isGone = chosen !== null && !isStillFree(days, chosen);
    const fault = isGone ? goneText(chosen) : timeFault;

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
    timeFault,
}: PickupPartProps) {
    return (
        <CheckoutSection
            className={className}
            part={CheckoutPart.Pickup}
            title="Afhalen"
        >
            {pickup.days.length === 0 || pickup.problem !== null ? (
                <ReasonOfNoTimes
                    contactUrl={contactUrl}
                    problem={pickup.problem}
                />
            ) : (
                <>
                    {preorder !== null && (
                        <PickupNote icon={IconName.Calendar}>
                            {preorderText(preorder)}
                        </PickupNote>
                    )}
                    <MomentChoice
                        chosen={chosen}
                        onChoose={onChoose}
                        pickup={pickup}
                        timeFault={timeFault}
                    />
                </>
            )}
            <Field data-invalid={noteFault !== null}>
                <FieldLabel>Opmerkingen</FieldLabel>
                <Textarea
                    placeholder="Bijv. extra vet eraf, grof gehakt, etc."
                    {...note}
                    aria-describedby={
                        noteFault === null ? undefined : NOTE_FAULT_ID
                    }
                    aria-invalid={noteFault !== null}
                    className="min-h-size-96-112"
                    id={NOTE_ID}
                />
                <FieldError id={NOTE_FAULT_ID}>{noteFault}</FieldError>
            </Field>
        </CheckoutSection>
    );
}

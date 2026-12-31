'use client';

import { speaksAtMollie } from '@minomarkt/shared/mollie-locale';
import { PayMethod } from '@minomarkt/shared/values/order';
import { useLocale, useTranslations } from 'next-intl';
import {
    type Ref,
    useEffect,
    useEffectEvent,
    useId,
    useImperativeHandle,
    useRef,
    useState,
} from 'react';

import { Lock } from '~/components/drawings/lock';
import { Collapsible, CollapsibleContent } from '~/components/ui/collapsible';
import { Field, FieldError, FieldGroup } from '~/components/ui/field';
import type { Translator } from '~/lib/i18n/translator';

import { cardUnavailable } from './card-unavailable';
import {
    CardField,
    type CardFieldChange,
    type CardForm,
    type CardSettings,
    type CardToken,
    openCardForm,
} from './mollie-script';
import type { ChosenWay } from './ways-to-pay';

export interface CardFieldsHandle {
    readonly askToken: () => Promise<CardToken>;
}

interface CardFieldsProps {
    readonly isShown: boolean;
    readonly onUnavailable: () => void;
    readonly ref?: Ref<CardFieldsHandle>;
    readonly settings: CardSettings;
}

type Faults = Partial<Record<CardField, CardFieldChange>>;

export async function readCardToken(
    t: Translator<'order'>,
    chosen: ChosenWay | null,
    fields: CardFieldsHandle | null,
    showFault: (text: string) => void,
): Promise<string | null | undefined> {
    if (chosen?.method !== PayMethod.CreditCard) {
        return null;
    }
    const answer = await fields?.askToken();
    if (answer?.token) {
        return answer.token;
    }
    showFault(answer?.fault ?? t('pay.card.notPossible'));
    return undefined;
}

const FIELDS = [
    { field: CardField.Holder, name: 'holder', width: 'wide' },
    { field: CardField.Number, name: 'number', width: 'wide' },
    {
        field: CardField.ExpiryDate,
        name: 'expiry',
        width: 'paired',
    },
    { field: CardField.Code, name: 'code', width: 'paired' },
] as const;

const FIRST_MISTAKE = '.mollie-component.is-invalid';

const FRAME = [
    'min-h-size-52-60',
    '[&_.mollie-component]:h-size-52-60 [&_.mollie-component]:rounded-corner-17-20',
    '[&_.mollie-component]:border-2 [&_.mollie-component]:border-primary-700',
    '[&_.mollie-component]:bg-white [&_.mollie-component]:px-space-16-20',
    '[&_.mollie-component]:transition-[border-color]',
    '[&_.mollie-component:hover]:border-primary-800',
    '[&_.mollie-component.is-invalid]:border-3',
    '[&_.mollie-component.is-invalid]:border-primary-700',
    '[&_.mollie-component.has-focus]:field-focus',
].join(' ');

function reportCardFailure(): void {
    void cardUnavailable().catch(() => {
        reportError(new Error('Card form report failed'));
    });
}

export function CardFields({
    isShown,
    onUnavailable,
    ref,
    settings,
}: CardFieldsProps) {
    const { profileId, testMode } = settings;
    const locale = useLocale();
    const t = useTranslations('order.pay.card');
    const faultIn = (fault: string | null, own: string) =>
        fault !== null && speaksAtMollie(locale) ? fault : own;
    const id = useId();
    const form = useRef<CardForm | null>(null);
    const group = useRef<HTMLDivElement>(null);
    const places = useRef<Partial<Record<CardField, HTMLElement | null>>>({});
    const [wasShown, setWasShown] = useState(isShown);
    const [isAsked, setIsAsked] = useState(false);
    const [changes, setChanges] = useState<Faults>({});
    if (isShown && !wasShown) {
        setWasShown(true);
    }

    const tellUnavailable = useEffectEvent(() => {
        reportCardFailure();
        onUnavailable();
    });

    useEffect(() => {
        if (!wasShown) {
            return;
        }
        let isLeft = false;
        let leave: (() => void) | null = null;
        const open = async (): Promise<void> => {
            try {
                const opened = await openCardForm(
                    { profileId, testMode },
                    locale,
                );
                const { cardHolder, cardNumber, expiryDate, verificationCode } =
                    places.current;
                if (
                    isLeft ||
                    !cardHolder ||
                    !cardNumber ||
                    !expiryDate ||
                    !verificationCode
                ) {
                    return;
                }
                leave = opened.mount(
                    { cardHolder, cardNumber, expiryDate, verificationCode },
                    (change) =>
                        setChanges((known) => ({
                            ...known,
                            [change.field]: change,
                        })),
                );
                form.current = opened;
            } catch {
                if (!isLeft) {
                    tellUnavailable();
                }
            }
        };
        void open();
        return () => {
            isLeft = true;
            form.current = null;
            leave?.();
        };
    }, [locale, profileId, testMode, wasShown]);

    useImperativeHandle(ref, () => ({
        askToken: async () => {
            setIsAsked(true);
            const active = form.current;
            if (active === null) {
                return { fault: t('notPossible'), token: null };
            }
            let answer: CardToken;
            try {
                answer = await active.askToken();
            } catch {
                reportCardFailure();
                return { fault: t('notPossible'), token: null };
            }
            if (active !== form.current) {
                return { fault: t('notPossible'), token: null };
            }
            if (answer.token !== null) {
                return answer;
            }
            group.current
                ?.querySelector(FIRST_MISTAKE)
                ?.scrollIntoView({ block: 'center' });
            return { fault: faultIn(answer.fault, t('check')), token: null };
        },
    }));

    return (
        <Collapsible open={isShown}>
            <CollapsibleContent>
                <div className="pt-space-12-14" ref={group}>
                    <FieldGroup>
                        {FIELDS.map(({ field, name, width }) => {
                            const change = changes[field];
                            const fault =
                                change?.fault && (change.isTouched || isAsked)
                                    ? faultIn(change.fault, t('checkField'))
                                    : null;
                            const labelId = `${id}-${field}`;
                            const faultId = `${labelId}-fault`;
                            return (
                                <Field key={field} width={width}>
                                    <span
                                        className="mb-1.5 block text-16-17 leading-[1.3] font-bold"
                                        id={labelId}
                                    >
                                        {t(name)}
                                    </span>
                                    <div
                                        aria-describedby={
                                            fault === null ? undefined : faultId
                                        }
                                        aria-labelledby={labelId}
                                        className={FRAME}
                                        ref={(element) => {
                                            places.current[field] = element;
                                        }}
                                        role="group"
                                    />
                                    <FieldError id={faultId}>
                                        {fault}
                                    </FieldError>
                                </Field>
                            );
                        })}
                    </FieldGroup>
                    <p className="mt-space-12-14 flex items-center gap-[0.35em] text-16-17">
                        <Lock className="h-size-20-22 w-auto shrink-0" />
                        {t('safe')}
                    </p>
                </div>
            </CollapsibleContent>
        </Collapsible>
    );
}

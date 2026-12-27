'use client';

import { PayMethod } from '@minomarkt/shared/values/order';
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

export const CARD_NOT_POSSIBLE =
    'Betalen met kaart lukt nu niet. Kies een andere manier.';

export async function readCardToken(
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
    showFault(answer?.fault ?? CARD_NOT_POSSIBLE);
    return undefined;
}

const FIELDS = [
    { field: CardField.Holder, label: 'Naam op de kaart', width: 'wide' },
    { field: CardField.Number, label: 'Kaartnummer', width: 'wide' },
    {
        field: CardField.ExpiryDate,
        label: 'Vervaldatum (MM / JJ)',
        width: 'paired',
    },
    { field: CardField.Code, label: 'CVC/CVV', width: 'paired' },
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

export function CardFields({
    isShown,
    onUnavailable,
    ref,
    settings,
}: CardFieldsProps) {
    const { profileId, testMode } = settings;
    const id = useId();
    const form = useRef<CardForm | null>(null);
    const group = useRef<HTMLDivElement>(null);
    const places = useRef<Partial<Record<CardField, HTMLElement>>>({});
    const [wasShown, setWasShown] = useState(isShown);
    const [isAsked, setIsAsked] = useState(false);
    const [changes, setChanges] = useState<Faults>({});
    if (isShown && !wasShown) {
        setWasShown(true);
    }

    const tellUnavailable = useEffectEvent((error: unknown) => {
        reportError(error);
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
                const opened = await openCardForm({ profileId, testMode });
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
            } catch (error) {
                if (!isLeft) {
                    tellUnavailable(error);
                }
            }
        };
        void open();
        return () => {
            isLeft = true;
            form.current = null;
            leave?.();
        };
    }, [profileId, testMode, wasShown]);

    useImperativeHandle(ref, () => ({
        askToken: async () => {
            setIsAsked(true);
            if (form.current === null) {
                return { fault: CARD_NOT_POSSIBLE, token: null };
            }
            const answer = await form.current.askToken();
            if (answer.token === null) {
                group.current
                    ?.querySelector(FIRST_MISTAKE)
                    ?.scrollIntoView({ block: 'center' });
            }
            return answer;
        },
    }));

    return (
        <Collapsible open={isShown}>
            <CollapsibleContent>
                <div className="pt-space-12-14" ref={group}>
                    <FieldGroup>
                        {FIELDS.map(({ field, label, width }) => {
                            const change = changes[field];
                            const fault =
                                change && (change.isTouched || isAsked)
                                    ? change.fault
                                    : null;
                            const labelId = `${id}-${field}`;
                            const faultId = `${labelId}-fault`;
                            return (
                                <Field key={field} width={width}>
                                    <span
                                        className="mb-1.5 block text-16-17 leading-[1.3] font-bold"
                                        id={labelId}
                                    >
                                        {label}
                                    </span>
                                    <div
                                        aria-describedby={
                                            fault === null ? undefined : faultId
                                        }
                                        aria-labelledby={labelId}
                                        className={FRAME}
                                        ref={(element) => {
                                            places.current[field] =
                                                element ?? undefined;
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
                        Veilig betalen via Mollie
                    </p>
                </div>
            </CollapsibleContent>
        </Collapsible>
    );
}

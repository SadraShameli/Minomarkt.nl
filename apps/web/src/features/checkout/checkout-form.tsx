'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import type { PickupForCart } from '@minomarkt/shared/shapes/checkout';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import type { ConfirmationWays } from '@minomarkt/shared/shapes/site-settings';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import {
    type SubmitEvent,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';
import {
    type FieldErrors,
    FormProvider,
    useForm,
    useFormState,
    useWatch,
} from 'react-hook-form';

import { MessageSource, replaceMessages } from '~/components/messages';
import { CheckoutField } from '~/components/problem-text/checkout';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { lostCoupons, useCart } from '~/features/cart';
import type { CartAnswer } from '~/features/cart/cart-answer';
import {
    measureBeginCheckout,
    measureSelectPickupSlot,
    openPrivatePage,
} from '~/features/measuring';
import {
    CARD_NOT_POSSIBLE,
    type CardFieldsHandle,
    type CardSettings,
    type ChosenWay,
    lastButtonText,
    payOptions,
    PayPart,
    PayPlace,
    type Seller,
    useWaysHere,
    wayOf,
    type WaysThatAreOn,
} from '~/features/order';
import { holdPress } from '~/lib/press-guard';
import { useFreshPage } from '~/lib/use-fresh-page';

import { type ChangedTotal, ChangesWindow } from './changes-window';
import { CheckoutSection, useCheckoutParts } from './checkout-parts';
import { CollectBox } from './collect-box';
import { DetailsPart } from './details-part';
import {
    DetailsSaver,
    type Draft,
    forgetDraft,
    newestDetails,
    readDraft,
} from './draft';
import { fieldId } from './field-id';
import { isStillFree, useFreshTimes } from './fresh-times';
import {
    measureAnswer,
    measureRefusal,
    measureSentOrder,
} from './measure-checkout';
import { PickupPart } from './pickup-part';
import {
    askForOrder,
    cartFaults,
    changesTimes,
    contentOf,
    type EntryField,
    type FieldFault,
    noAnswerText,
    shownRefusal,
} from './place-order';
import { saveDetails } from './save-details';
import { CheckoutEntry } from './schema';
import {
    type Collector,
    isSameCollector,
    type SavedAddress,
} from './start-contact';
import { CheckoutPart, filledParts } from './steps-done';
import { submitOrder } from './submit-order';
import { Summary } from './summary';

const CART_PAGE = '/cart/';

const GRID =
    'grid grid-cols-[minmax(0,1fr)] gap-3.5 desktop:gap-6 min-[1001px]:grid-cols-[minmax(0,1fr)_clamp(380px,31vw,440px)] min-[1001px]:grid-rows-[auto_auto_1fr] min-[1001px]:items-start';

const FIELD_ORDER = [
    ['firstName', CheckoutField.FirstName],
    ['lastName', CheckoutField.LastName],
    ['phone', CheckoutField.Phone],
    ['email', CheckoutField.Email],
    ['pickup', CheckoutField.Time],
    ['note', CheckoutField.Note],
    ['pickupConfirmed', CheckoutField.PickupConfirmed],
] as const satisfies readonly (readonly [EntryField, CheckoutField])[];

export interface CheckoutFormProps {
    readonly accountEmail: string | null;
    readonly addresses: readonly SavedAddress[];
    readonly card: CardSettings | null;
    readonly collector: Collector;
    readonly contactUrl: string;
    readonly firstCart: CartView;
    readonly firstPickup: PickupForCart;
    readonly loaded: CartAnswer;
    readonly privacyUrl: string;
    readonly seller: Seller;
    readonly ways: WaysThatAreOn;
    readonly waysToConfirm: ConfirmationWays;
}

interface Agreed {
    readonly changes: ChangedTotal['changes'];
    readonly totalCents: number;
}

function startWay(
    { method, way }: ReturnType<typeof newestDetails>,
    ways: WaysThatAreOn,
): ChosenWay | null {
    const options = payOptions(ways);
    const kept = way === WayToPay.Cash ? way : method;
    const option = options.find((one) => one === kept) ?? options[0];
    return option === undefined ? null : wayOf(option);
}

function elementOf(field: EntryField): HTMLElement | null {
    const known = FIELD_ORDER.find(([name]) => name === field)?.[1];
    const element = known && document.getElementById(fieldId(known));
    return (
        element ||
        (known === CheckoutField.Time
            ? document.getElementById(fieldId(CheckoutField.Pickup))
            : null)
    );
}

function showMistake(field: EntryField): void {
    const element = elementOf(field);
    element?.focus({ preventScroll: true });
    element?.scrollIntoView({ block: 'center' });
}

function firstMistake(faults: readonly EntryField[]): EntryField | undefined {
    return FIELD_ORDER.find(([field]) => faults.includes(field))?.[0];
}

function showMessages(texts: readonly string[]): void {
    replaceMessages(
        MessageSource.Checkout,
        texts.map((text) => ({ kind: 'error', text })),
    );
}

export function CheckoutForm({
    accountEmail,
    addresses,
    card,
    collector,
    contactUrl,
    firstCart,
    firstPickup,
    loaded,
    privacyUrl,
    seller,
    ways: waysOfShop,
    waysToConfirm,
}: CheckoutFormProps) {
    const { cart: kept, isWaiting, orderAddress, store } = useCart();
    const cart = kept ?? firstCart;
    const { showFilled } = useCheckoutParts();
    const { pickup, readAgain } = useFreshTimes(firstPickup);
    const [saver] = useState(
        () =>
            new DetailsSaver({
                onSaved: (saved) => {
                    const lost = lostCoupons({
                        after: saved.cart,
                        before: store.read().cart,
                    });
                    store.take({ kept: saved, problem: null });
                    if (lost.length > 0) {
                        replaceMessages(MessageSource.Checkout, lost);
                    }
                },
                save: saveDetails,
            }),
    );
    const [start] = useState(() => newestDetails(firstCart, {}));
    const form = useForm<CheckoutEntry>({
        defaultValues: {
            email: start.email,
            ...collector,
            note: start.note,
            pickup: start.pickup ?? firstPickup.start,
            pickupConfirmed: false,
            reviewRefused: start.reviewRefused,
        },
        mode: 'onTouched',
        resolver: zodResolver(CheckoutEntry),
        shouldFocusError: false,
    });
    const { control, getValues, handleSubmit, register, setError, setValue } =
        form;
    const { errors } = useFormState({ control });
    const [wished, setWished] = useState(() => startWay(start, waysOfShop));
    const { chosen, ways } = useWaysHere(waysOfShop, wished);
    const [isSending, setIsSending] = useState(false);
    const [changed, setChanged] = useState<ChangedTotal | null>(null);
    const [hasStarted, setHasStarted] = useState(false);
    const cardFields = useRef<CardFieldsHandle>(null);
    const key = useRef<string | null>(null);
    const [firstName, phone, time, isPickupConfirmed] = useWatch({
        control,
        name: ['firstName', 'phone', 'pickup', 'pickupConfirmed'],
    });

    const totalCents = cart.amounts.total.netCents;
    const content = contentOf(cart);
    const faults = cartFaults(cart);
    const hasTime = time !== null && isStillFree(pickup.days, time);
    const cannotOrder = faults.length > 0 || pickup.problem !== null;

    const begin = useEffectEvent((): void => {
        store.take(loaded);
        setHasStarted(true);
        measureBeginCheckout(firstCart);
        const draft = readDraft();
        const { method, pickup: typedTime, way, ...typed } = draft;
        for (const [name, value] of Object.entries(typed)) {
            if (value !== undefined && name in getValues()) {
                setValue(name as EntryField, value);
            }
        }
        if (typedTime) {
            setValue('pickup', typedTime);
        }
        if (way !== undefined) {
            setWished(
                startWay({ ...start, method: method ?? null, way }, waysOfShop),
            );
        }
        const missing: Draft = {
            ...(isSameCollector(collector, start) ? {} : collector),
            ...(start.pickup === null && firstPickup.start !== null
                ? { pickup: firstPickup.start }
                : {}),
        };
        saver.choose({ ...missing, ...draft });
    });

    useEffect(() => {
        begin();
    }, []);

    const emptyBox = useEffectEvent((): void => {
        setValue('pickupConfirmed', false);
    });
    const knownContent = useRef(content);

    useEffect(() => {
        if (knownContent.current !== content) {
            knownContent.current = content;
            emptyBox();
        }
    }, [content]);

    useEffect(() => {
        if (orderAddress !== null) {
            openPrivatePage(orderAddress);
        } else if (hasStarted && !isWaiting && !kept?.count) {
            window.location.replace(CART_PAGE);
        }
    }, [hasStarted, isWaiting, kept, orderAddress]);

    useEffect(() => {
        showFilled(
            filledParts({ firstName, hasTime, isPickupConfirmed, phone }),
        );
    }, [firstName, hasTime, isPickupConfirmed, phone, showFilled]);

    useFreshPage();

    function showFaults(shown: readonly FieldFault[]): void {
        for (const { field, text } of shown) {
            setError(field, { message: text, type: 'shop' });
        }
        const first = firstMistake(shown.map(({ field }) => field));
        if (first !== undefined) {
            showMistake(first);
        }
    }

    async function refuse(problem: ShopProblem): Promise<boolean> {
        if (problem.code === ProblemCode.CartAlreadyOrdered) {
            forgetDraft();
            return leaveFor(problem.values.address);
        }
        if (problem.code === ProblemCode.CartEmpty) {
            return leaveFor(CART_PAGE);
        }
        if (changesTimes(problem)) {
            await readAgain();
        }
        const { faults: all, messages } = shownRefusal(problem);
        const { atField = [], elsewhere = [] } = Object.groupBy(
            all,
            ({ field }) => (elementOf(field) ? 'atField' : 'elsewhere'),
        );
        showMessages([...elsewhere.map(({ text }) => text), ...messages]);
        showFaults(atField);
        return false;
    }

    async function readCardToken(): Promise<string | null | undefined> {
        if (chosen?.method !== PayMethod.CreditCard || totalCents === 0) {
            return null;
        }
        const answer = await cardFields.current?.askToken();
        if (answer?.token) {
            return answer.token;
        }
        showMessages([answer?.fault ?? CARD_NOT_POSSIBLE]);
        return undefined;
    }

    async function order(
        { pickup: chosenTime, pickupConfirmed }: CheckoutEntry,
        agreed: Agreed,
    ): Promise<boolean> {
        measureSentOrder(cart, chosen);
        const unsaved = await saver.saveNow();
        if (unsaved !== null) {
            measureRefusal(unsaved);
            return refuse(unsaved);
        }
        saver.close();
        await store.settled();
        const payment = chosen ?? wayOf(WayToPay.Cash);
        const cardToken = await readCardToken();
        if (chosenTime === null || cardToken === undefined) {
            return false;
        }
        key.current ??= crypto.randomUUID();
        const answer = await askForOrder(submitOrder, {
            agreedChanges: [...agreed.changes],
            cardToken,
            expectedTotalCents: agreed.totalCents,
            key: key.current,
            method: payment.method,
            pickup: chosenTime,
            pickupConfirmed,
            way: payment.way,
        });
        measureAnswer(answer);
        if (answer === null) {
            showMessages([noAnswerText(payment.way)]);
            return false;
        }
        if ('next' in answer) {
            forgetDraft();
            return leaveFor(answer.next);
        }
        const { kept: present, problem } = answer;
        store.take({ kept: present, problem: null });
        if (problem.code === ProblemCode.TotalChanged) {
            setChanged(problem.values);
            return false;
        }
        return refuse(problem);
    }

    function leaveFor(address: string): boolean {
        window.location.assign(address);
        return true;
    }

    async function send(entry: CheckoutEntry, agreed: Agreed): Promise<void> {
        const release = holdPress();
        setIsSending(true);
        showMessages([]);
        let isLeaving = false;
        try {
            isLeaving = await order(entry, agreed);
        } catch (error) {
            reportError(error);
            showMessages([GENERAL_FAULT]);
        } finally {
            release();
            if (!isLeaving) {
                saver.reopen();
                setIsSending(false);
            }
        }
    }

    function showMistakes(mistakes: FieldErrors<CheckoutEntry>): void {
        const first = firstMistake(
            FIELD_ORDER.map(([field]) => field).filter(
                (field) => mistakes[field] !== undefined,
            ),
        );
        if (first !== undefined) {
            showMistake(first);
        }
    }

    function submit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        if (isSending || cannotOrder) {
            return;
        }
        if (time !== null && !hasTime) {
            showMistake('pickup');
            return;
        }
        void handleSubmit(
            (entry) => send(entry, { changes: [], totalCents }),
            showMistakes,
        )(event);
    }

    function agree(): void {
        if (changed === null) {
            return;
        }
        const { changes, newCents } = changed;
        setChanged(null);
        void send(
            { ...getValues(), pickupConfirmed: true },
            { changes, totalCents: newCents },
        );
    }

    function chooseTime(next: ChosenTime | null): void {
        setValue('pickup', next, { shouldValidate: next !== null });
        measureSelectPickupSlot();
        if (next !== null) {
            saver.choose({ pickup: next });
        }
    }

    function chooseWay(next: ChosenWay): void {
        setWished(next);
        saver.choose(next);
    }

    return (
        <FormProvider {...form}>
            <form
                aria-busy={isSending}
                aria-label="Afrekenen"
                className={GRID}
                method="post"
                noValidate
                onSubmit={submit}
            >
                <div className="contents" inert={isSending}>
                    <DetailsPart
                        accountEmail={accountEmail}
                        addresses={addresses}
                        className="min-[1001px]:col-start-1"
                        mayAskReview={cart.mayAskReview}
                        saver={saver}
                        waysToConfirm={waysToConfirm}
                    />
                    <PickupPart
                        chosen={time}
                        className="min-[1001px]:col-start-1"
                        contactUrl={contactUrl}
                        note={register('note', {
                            onBlur: () => {
                                void saver.saveNow();
                            },
                            onChange: ({
                                target,
                            }: {
                                target: HTMLTextAreaElement;
                            }) => saver.type({ note: target.value }),
                        })}
                        noteFault={errors.note?.message ?? null}
                        onChoose={chooseTime}
                        pickup={pickup}
                        preorder={cart.preorder}
                        timeFault={errors.pickup?.message ?? null}
                    />
                    <Summary
                        cart={cart}
                        className="min-[1001px]:col-start-2 min-[1001px]:row-[1/4]"
                        faults={faults}
                    />
                </div>
                <CheckoutSection
                    className="min-[1001px]:col-start-1"
                    part={CheckoutPart.Payment}
                    title="Betaling"
                >
                    <PayPart
                        card={card}
                        cardRef={cardFields}
                        chosen={chosen}
                        coolingOff={cart.coolingOff}
                        isBlocked={cannotOrder}
                        isSending={isSending}
                        onChoose={chooseWay}
                        pickup={hasTime ? time : null}
                        place={PayPlace.Checkout}
                        seller={seller}
                        totalCents={totalCents}
                        ways={ways}
                    >
                        <CollectBox privacyUrl={privacyUrl} />
                    </PayPart>
                </CheckoutSection>
            </form>
            <ChangesWindow
                buttonText={lastButtonText(
                    PayPlace.Checkout,
                    changed?.newCents ?? totalCents,
                    chosen,
                )}
                changed={changed}
                onAgree={agree}
                onLeave={() => setChanged(null)}
            />
        </FormProvider>
    );
}

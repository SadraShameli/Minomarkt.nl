'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { PickupForCart } from '@minomarkt/shared/shapes/checkout';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { WayToPay } from '@minomarkt/shared/values/order';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import {
    type SubmitEvent,
    useEffect,
    useEffectEvent,
    useLayoutEffect,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';
import {
    type FieldErrors,
    FormProvider,
    useForm,
    useFormState,
    useWatch,
} from 'react-hook-form';

import { MessageSource, replaceMessages } from '~/components/messages';
import {
    CheckoutField,
    orderingOffText,
} from '~/components/problem-text/checkout';
import { useShopWords } from '~/components/problem-text/shop-words';
import { lostCoupons, useCart } from '~/features/cart';
import type { CartAnswer } from '~/features/cart/cart-answer';
import {
    measureBeginCheckout,
    measureSelectPickupSlot,
    openPrivatePage,
} from '~/features/measuring';
import {
    type CardFieldsHandle,
    type CardSettings,
    type ChosenWay,
    lastButtonText,
    PayPart,
    PayPlace,
    readCardToken,
    startWay,
    useWaysHere,
    wayOf,
    type WaysThatAreOn,
} from '~/features/order';
import { useOpenPayment } from '~/features/order/pay/open-payment';
import { PaymentRecovery } from '~/features/order/pay/payment-recovery';
import { openAddress, replaceAddress } from '~/lib/i18n/open-address';
import { neverChanges } from '~/lib/never-changes';
import { useLatePart } from '~/lib/on-demand';
import {
    afterPhoneCheck,
    isPhoneSoFar,
    loadPhoneCheck,
    phoneCheck,
} from '~/lib/phone-check';
import { holdPress } from '~/lib/press-guard';
import { routes } from '~/lib/routes';

import { saveDetails, type SentOrder, submitOrder } from './actions';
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
import { filledParts } from './filled-parts';
import { isStillFree, useFreshCheckout } from './fresh-times';
import { PickupPart } from './pickup-part';
import {
    askForOrder,
    cartFaults,
    changesTimes,
    contentOf,
    type EntryField,
    type FieldFault,
    measureAnswer,
    measureRefusal,
    measureSentOrder,
    noAnswerText,
    shownRefusal,
} from './place-order';
import { type CheckoutEntry, checkoutEntry, fieldId } from './schema';
import {
    type Collector,
    isSameCollector,
    type SavedAddress,
} from './start-contact';
import { CheckoutPart } from './steps-done';
import { Summary } from './summary';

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

const TYPED_FIELDS = [
    'firstName',
    'lastName',
    'phone',
    'email',
    'note',
] as const satisfies readonly EntryField[];

type TypedField = (typeof TYPED_FIELDS)[number];

export interface CheckoutFormProps {
    readonly accountEmail: string | null;
    readonly addresses: readonly SavedAddress[];
    readonly card: CardSettings | null;
    readonly collector: Collector;
    readonly contactUrl: string;
    readonly customerId: Id | null;
    readonly firstCart: CartView;
    readonly firstPickup: PickupForCart;
    readonly loaded: CartAnswer;
    readonly privacyUrl: string;
    readonly ways: WaysThatAreOn;
}

interface Agreed {
    readonly changes: ChangedTotal['changes'];
    readonly totalCents: number;
}

function keptWay({
    method,
    way,
}: Pick<ReturnType<typeof newestDetails>, 'method' | 'way'>) {
    return way === WayToPay.Cash ? way : method;
}

function draftedWay(customerId: Id | null) {
    const { method = null, way } = readDraft(customerId);
    return way && keptWay({ method, way });
}

function elementOf(field: EntryField): HTMLElement | null {
    const known = FIELD_ORDER.find(([name]) => name === field)?.[1];
    const element = known && document.getElementById(fieldId(known));
    return (
        element ??
        (known === CheckoutField.Time
            ? document.getElementById(fieldId(CheckoutField.Pickup))
            : null)
    );
}

function typedEarly(
    fields: HTMLFormControlsCollection | undefined,
    first: Pick<CheckoutEntry, TypedField>,
): Draft {
    return Object.fromEntries(
        TYPED_FIELDS.flatMap((field) => {
            const element = fields?.namedItem(field);
            return (element instanceof HTMLInputElement ||
                element instanceof HTMLTextAreaElement) &&
                element.value !== first[field]
                ? [[field, element.value]]
                : [];
        }),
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
    customerId,
    firstCart,
    firstPickup,
    loaded,
    privacyUrl,
    ways: waysOfShop,
}: CheckoutFormProps) {
    const t = useTranslations('checkout');
    const orderWords = useTranslations('order');
    const words = useShopWords();
    const {
        cart: kept,
        cartClient,
        isKnown,
        isWaiting,
        orderAddress,
    } = useCart();
    const cart = kept ?? firstCart;
    const { showFilled } = useCheckoutParts();
    const [isSending, setIsSending] = useState(false);
    const { closed, pickup, readAgain } = useFreshCheckout(firstPickup, {
        isSending,
        owner: customerId,
    });
    const { mutateAsync: sendDetails } = useMutation({
        mutationFn: (sent: Parameters<typeof saveDetails>[0]) =>
            saveDetails(sent),
        networkMode: 'always',
        retry: false,
    });
    const { mutateAsync: sendOrder } = useMutation({
        mutationFn: (sent: SentOrder) => askForOrder(submitOrder, sent),
        networkMode: 'always',
        retry: false,
    });
    const [saver] = useState(
        () =>
            new DetailsSaver({
                owner: customerId,
                save: async (sent) => {
                    const { before, ...answer } = await cartClient.save(() =>
                        sendDetails(sent),
                    );
                    const lost = answer.kept
                        ? lostCoupons(
                              { after: answer.kept.cart, before },
                              words,
                          )
                        : [];
                    if (lost.length > 0) {
                        replaceMessages(MessageSource.Checkout, lost);
                    }
                    return answer;
                },
            }),
    );
    const [start] = useState(() => newestDetails(firstCart, {}));
    const isChosenBefore =
        start.pickup !== null &&
        !start.pickupByShop &&
        isStillFree(firstPickup.days, start.pickup);
    const [isTimeByShop, setIsTimeByShop] = useState(!isChosenBefore);
    const [timeBefore, setTimeBefore] = useState<ChosenTime | null>(null);
    const [schema] = useState(() => checkoutEntry(words, isPhoneSoFar));
    const form = useForm<CheckoutEntry>({
        defaultValues: {
            email: start.email,
            ...collector,
            note: start.note,
            pickup: isChosenBefore ? start.pickup : firstPickup.start,
            pickupConfirmed: false,
        },
        mode: 'onTouched',
        resolver: afterPhoneCheck(zodResolver(schema)),
        shouldFocusError: false,
    });
    const { control, getValues, handleSubmit, register, setError, setValue } =
        form;
    const { errors } = useFormState({ control });
    const [wished, setWished] = useState(() =>
        startWay(waysOfShop, keptWay(start)),
    );
    const drafted = useSyncExternalStore(
        neverChanges,
        () => draftedWay(customerId),
        () => undefined,
    );
    const [isDraftTaken, setIsDraftTaken] = useState(false);
    if (drafted !== undefined && !isDraftTaken) {
        setIsDraftTaken(true);
        setWished(startWay(waysOfShop, drafted));
    }
    const { chosen, ways } = useWaysHere(waysOfShop, wished);
    const [changed, setChanged] = useState<ChangedTotal | null>(null);
    const cardFields = useRef<CardFieldsHandle>(null);
    const filledForm = useRef<HTMLFormElement>(null);
    const isChecking = useRef(false);
    const key = useRef<string | null>(null);
    const [firstName, phone, typedTime, isPickupConfirmed] = useWatch({
        control,
        name: ['firstName', 'phone', 'pickup', 'pickupConfirmed'],
    });
    const phonePart = useLatePart(phoneCheck, phone !== '');

    const totalCents = cart.amounts.total.netCents;
    const content = contentOf(cart);
    const faults = [
        ...(closed ? [orderingOffText(closed.reopensAt, words)] : []),
        ...cartFaults(cart, words),
    ];
    const isMoving =
        isTimeByShop &&
        !isSending &&
        pickup.start !== null &&
        (typedTime === null || !isStillFree(pickup.days, typedTime));
    const [wasMoving, setWasMoving] = useState(false);
    if (isMoving !== wasMoving) {
        setWasMoving(isMoving);
        if (isMoving) {
            setTimeBefore(typedTime);
        }
    }
    const time = isMoving ? pickup.start : typedTime;
    const hasTime = time !== null && isStillFree(pickup.days, time);
    const cannotOrder = faults.length > 0 || pickup.problem !== null;

    const begin = useEffectEvent((): void => {
        cartClient.open(loaded);
        measureBeginCheckout(firstCart);
        const draft = {
            ...readDraft(customerId),
            ...typedEarly(filledForm.current?.elements, {
                email: start.email,
                ...collector,
                note: start.note,
            }),
        };
        const { pickup: draftedTime, pickupByShop, ...typed } = draft;
        for (const [name, value] of Object.entries(typed)) {
            if (Object.hasOwn(getValues(), name)) {
                setValue(name as EntryField, value);
            }
        }
        const isKeptFree =
            start.pickup !== null &&
            isStillFree(firstPickup.days, start.pickup);
        const isDraftChosen =
            draftedTime !== undefined &&
            pickupByShop !== true &&
            isStillFree(firstPickup.days, draftedTime);
        if (isDraftChosen) {
            setValue('pickup', draftedTime);
            setIsTimeByShop(false);
        }
        const chosenTime = isDraftChosen ? draftedTime : start.pickup;
        const hasOwnTime = isDraftChosen || !isTimeByShop;
        const savedTime = hasOwnTime ? chosenTime : firstPickup.start;
        saver.choose({
            ...(!isSameCollector(collector, start) && collector),
            ...typed,
            ...(savedTime !== null &&
                (draftedTime !== undefined || !isKeptFree) && {
                    pickup: savedTime,
                    pickupByShop: !hasOwnTime,
                }),
        });
    });

    useLayoutEffect(
        () => cartClient.standOnPageOf(customerId),
        [cartClient, customerId],
    );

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

    const followCart = useEffectEvent((): void => {
        const newest = cartClient.read();
        if (
            !newest.isKnown ||
            newest.cart !== kept ||
            newest.orderAddress !== orderAddress
        ) {
            return;
        }
        if (orderAddress !== null) {
            openPrivatePage(orderAddress);
        } else if (!newest.isWaiting && !kept?.count) {
            replaceAddress(routes.cart);
        }
    });

    useEffect(() => {
        followCart();
    }, [isKnown, isWaiting, kept, orderAddress]);

    useEffect(() => {
        showFilled(
            filledParts({
                firstName,
                hasPhone: phonePart?.isPhone(phone) ?? false,
                hasTime,
                isPickupConfirmed,
            }),
        );
    }, [firstName, hasTime, isPickupConfirmed, phone, phonePart, showFilled]);

    const moveTime = useEffectEvent((): void => {
        if (time !== null) {
            setValue('pickup', time);
            saver.choose({ pickup: time, pickupByShop: true });
        }
    });

    useEffect(() => {
        if (isMoving) {
            moveTime();
        }
    }, [isMoving]);

    const { openPayment, recovery } = useOpenPayment();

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
            return leaveFor(routes.cart);
        }
        if (changesTimes(problem)) {
            await readAgain();
        }
        const { faults: all, messages } = shownRefusal(problem, words);
        const atField = all.filter(({ field }) => elementOf(field) !== null);
        const elsewhere = all.filter((fault) => !atField.includes(fault));
        showMessages([...elsewhere.map(({ text }) => text), ...messages]);
        showFaults(atField);
        return false;
    }

    async function order(
        { pickup: chosenTime, pickupConfirmed }: CheckoutEntry,
        agreed: Agreed,
    ): Promise<boolean> {
        setIsTimeByShop(false);
        measureSentOrder(cart, chosen);
        const unsaved = await saver.saveNow();
        if (unsaved !== null) {
            measureRefusal(unsaved);
            return refuse(unsaved);
        }
        saver.close();
        await cartClient.settled();
        const payment = chosen ?? wayOf(WayToPay.Cash);
        const cardToken =
            totalCents === 0
                ? null
                : await readCardToken(
                      orderWords,
                      chosen,
                      cardFields.current,
                      (text) => showMessages([text]),
                  );
        if (chosenTime === null || cardToken === undefined) {
            return false;
        }
        key.current ??= crypto.randomUUID();
        const answer = await sendOrder({
            agreedChanges: [...agreed.changes],
            cardToken,
            expectedTotalCents: agreed.totalCents,
            key: key.current,
            method: payment.method,
            owner: customerId,
            pickup: chosenTime,
            pickupConfirmed,
            way: payment.way,
        });
        measureAnswer(answer);
        if (answer === null) {
            showMessages([noAnswerText(payment.way, t)]);
            return false;
        }
        if ('next' in answer) {
            forgetDraft();
            if (answer.order) {
                await openPayment(answer.next, answer.order);
                return true;
            }
            return leaveFor(answer.next);
        }
        const { kept: present, problem } = answer;
        cartClient.take({ kept: present, problem: null });
        if (problem.code === ProblemCode.TotalChanged) {
            setChanged(problem.values);
            return false;
        }
        return refuse(problem);
    }

    function leaveFor(address: string): boolean {
        openAddress(address);
        return true;
    }

    async function send(entry: CheckoutEntry, agreed: Agreed): Promise<void> {
        const release = holdPress();
        const followAgain = cartClient.hold();
        setIsSending(true);
        showMessages([]);
        let isLeaving = false;
        try {
            isLeaving = await order(entry, agreed);
        } catch (error) {
            reportError(error);
            showMessages([words.faults('general')]);
        } finally {
            release();
            if (!isLeaving) {
                saver.reopen();
                followAgain();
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

    async function submit(event: SubmitEvent<HTMLFormElement>): Promise<void> {
        event.preventDefault();
        if (isSending || isChecking.current || cannotOrder) {
            return;
        }
        if (time !== null && !hasTime) {
            showMistake('pickup');
            return;
        }
        isChecking.current = true;
        try {
            await handleSubmit(
                (entry) => send(entry, { changes: [], totalCents }),
                showMistakes,
            )(event);
        } finally {
            isChecking.current = false;
        }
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
        setIsTimeByShop(false);
        measureSelectPickupSlot();
        if (next !== null) {
            saver.choose({ pickup: next, pickupByShop: false });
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
                aria-label={t('title')}
                className={GRID}
                method="post"
                noValidate
                onFocus={() => void loadPhoneCheck()}
                onSubmit={(event) => void submit(event)}
                ref={filledForm}
            >
                <div className="contents" inert={isSending}>
                    <DetailsPart
                        accountEmail={accountEmail}
                        addresses={addresses}
                        className="min-[1001px]:col-start-1"
                        saver={saver}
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
                        timeBefore={isTimeByShop ? timeBefore : null}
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
                    title={t('payment')}
                >
                    <PayPart
                        card={card}
                        cardRef={cardFields}
                        chosen={chosen}
                        isBlocked={cannotOrder}
                        isSending={isSending}
                        onChoose={chooseWay}
                        place={PayPlace.Checkout}
                        totalCents={totalCents}
                        ways={ways}
                    >
                        <CollectBox privacyUrl={privacyUrl} />
                    </PayPart>
                </CheckoutSection>
            </form>
            <PaymentRecovery order={recovery} />
            <ChangesWindow
                buttonText={lastButtonText(
                    orderWords,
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

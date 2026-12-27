'use client';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Term } from '@minomarkt/shared/shapes/choices';
import type {
    OwnAllergens,
    SaveAllergensInput,
} from '@minomarkt/shared/shapes/own-dishes';
import { AllergenConsent } from '@minomarkt/shared/values/people';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    type SubmitEvent,
    useId,
    useRef,
    useState,
    useTransition,
} from 'react';

import { LeaveQuestion } from '~/components/leave-question';
import { MessageType, showMessage } from '~/components/messages';
import { Button } from '~/components/ui/button';
import { Checkbox } from '~/components/ui/checkbox';
import {
    Field,
    FieldContent,
    FieldError,
    FieldLabel,
} from '~/components/ui/field';
import { Label } from '~/components/ui/label';
import { toggleVariants } from '~/components/ui/toggle';
import {
    AccountPart,
    PART_TEXT,
    PartTitle,
} from '~/features/account/account-part';
import { submitAllergens } from '~/features/account/server/actions';
import { useVisitor } from '~/features/menu';
import { answerInTime } from '~/lib/answer-in-time';
import { cn } from '~/lib/utils';

import { useAllergenFault } from './use-allergen-fault';

const ALLERGEN = cn(
    toggleVariants(),
    'relative mb-0 cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-(--focus-ring) has-data-checked:bg-primary-950 has-data-checked:text-white has-data-checked:hover:bg-primary-950 has-data-checked:[&>svg]:block',
);

interface AllergenSettingsProps {
    readonly allergens: readonly Term[];
    readonly customerId: Id;
    readonly own: OwnAllergens;
}

export function AllergenSettings({
    allergens,
    customerId,
    own,
}: AllergenSettingsProps) {
    const t = useTranslations('account.allergens');
    const refusalText = useAllergenFault();
    const id = useId();
    const { keepAllergens } = useVisitor();
    const consentBox = useRef<HTMLButtonElement>(null);
    const title = useRef<HTMLHeadingElement>(null);
    const [consent, setConsent] = useState(own.consent);
    const [savedIds, setSavedIds] = useState<readonly Id[]>(() =>
        own.allergens.map((allergen) => allergen.id),
    );
    const [chosenIds, setChosenIds] = useState(savedIds);
    const [hasAgreed, setHasAgreed] = useState(false);
    const [isConsentMissing, setIsConsentMissing] = useState(false);
    const [isAgreeing, setIsAgreeing] = useState(false);
    const [isSending, startSending] = useTransition();
    const isChanged =
        chosenIds.length !== savedIds.length ||
        chosenIds.some((chosenId) => !savedIds.includes(chosenId));
    const hasConsent = consent === AllergenConsent.Given;
    const mayWithdraw = consent !== AllergenConsent.None;

    function send(wish: SaveAllergensInput): void {
        setIsAgreeing(wish.consent);
        startSending(async () => {
            const answer = await answerInTime(() =>
                submitAllergens(wish, customerId),
            );
            if (typeof answer === 'string') {
                showMessage({ kind: MessageType.Error, text: answer });
                return;
            }
            if (isProblem(answer)) {
                showMessage({
                    kind: MessageType.Error,
                    text: refusalText(answer),
                });
                return;
            }
            setConsent(answer.consent);
            const ids = answer.allergens.map((allergen) => allergen.id);
            setSavedIds(ids);
            setChosenIds(ids);
            setHasAgreed(false);
            keepAllergens(answer.allergens);
            showMessage({
                kind: MessageType.Success,
                text: wish.consent ? t('saved') : t('removed'),
            });
            if (!wish.consent) {
                title.current?.focus({ preventScroll: true });
            }
        });
    }

    function save(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        if (isSending) {
            return;
        }
        if (!hasConsent && !hasAgreed) {
            setIsConsentMissing(true);
            consentBox.current?.focus();
            return;
        }
        send({
            allergenIds: [...chosenIds],
            consent: true,
            consentText: t('consent'),
        });
    }

    function choose(allergenId: Id, isChosen: boolean): void {
        setChosenIds((before) =>
            isChosen
                ? [...before, allergenId]
                : before.filter((known) => known !== allergenId),
        );
    }

    return (
        <AccountPart>
            <div>
                <PartTitle
                    className="outline-none"
                    id={`${id}-title`}
                    ref={title}
                    tabIndex={-1}
                >
                    {t('title')}
                </PartTitle>
                <p className={PART_TEXT} id={`${id}-text`}>
                    {t('text')}
                </p>
            </div>
            <form
                aria-busy={isSending}
                className="grid gap-space-16-20"
                method="post"
                noValidate
                onSubmit={save}
            >
                {!hasConsent && (
                    <Field invalid={isConsentMissing} orientation="horizontal">
                        <Checkbox
                            checked={hasAgreed}
                            onCheckedChange={(isChecked) => {
                                setHasAgreed(isChecked);
                                setIsConsentMissing(false);
                            }}
                            ref={consentBox}
                        />
                        <FieldContent>
                            <FieldLabel>{t('consent')}</FieldLabel>
                            {isConsentMissing && (
                                <FieldError>{t('consentMissing')}</FieldError>
                            )}
                        </FieldContent>
                    </Field>
                )}
                <div
                    aria-describedby={`${id}-text`}
                    aria-labelledby={`${id}-title`}
                    className="flex flex-wrap gap-2 desktop:gap-2.5"
                    role="group"
                >
                    {allergens.map((allergen) => (
                        <Label className={ALLERGEN} key={allergen.id}>
                            <Check />
                            {allergen.name}
                            <Checkbox
                                checked={chosenIds.includes(allergen.id)}
                                className="absolute inset-0 my-0 size-full opacity-0 after:hidden"
                                onCheckedChange={(isChosen) => {
                                    choose(allergen.id, isChosen);
                                }}
                            />
                        </Label>
                    ))}
                </div>
                <div className="flex flex-wrap items-center gap-space-11-12">
                    <Button
                        aria-busy={isSending && isAgreeing}
                        aria-disabled={isSending}
                        type="submit"
                        variant="dark"
                    >
                        {t('save')}
                    </Button>
                    {mayWithdraw && (
                        <Button
                            aria-busy={isSending && !isAgreeing}
                            aria-disabled={isSending}
                            onClick={() => {
                                if (!isSending) {
                                    send({ consent: false });
                                }
                            }}
                            variant="secondary"
                        >
                            {t('withdraw')}
                        </Button>
                    )}
                </div>
            </form>
            <LeaveQuestion isTyped={isChanged} />
        </AccountPart>
    );
}

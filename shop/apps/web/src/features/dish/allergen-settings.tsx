'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Term } from '@minomarkt/shared/shapes/choices';
import {
    AllergenConsent,
    type OwnAllergens,
    type SaveAllergensInput,
} from '@minomarkt/shared/shapes/own-dishes';
import {
    type FormEvent,
    useId,
    useRef,
    useState,
    useTransition,
} from 'react';

import { Icon, IconName } from '~/components/icons';
import { MessageType, showMessage } from '~/components/messages';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { Button } from '~/components/ui/button';
import { Checkbox } from '~/components/ui/checkbox';
import {
    Field,
    FieldContent,
    FieldDescription,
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
import { useVisitor } from '~/features/menu';
import { answerInTime } from '~/lib/answer-in-time';
import { cn } from '~/lib/utils';

import { submitAllergens } from './allergen-action';

export const CONSENT_QUESTION =
    'Ja, bewaar mijn allergenen. Dit zijn gezondheidsgegevens. We gebruiken ze alleen om je te waarschuwen bij gerechten en bestellingen.';
export const CONSENT_NOTE =
    'Je kunt dit altijd intrekken. Dan verwijderen we je lijst meteen.';

const CONSENT_MISSING =
    'Geef eerst toestemming, anders mogen we je allergenen niet bewaren.';
const SAVED = 'Je allergenen zijn opgeslagen.';
const WITHDRAWN =
    'Je allergenen zijn verwijderd. We waarschuwen je niet meer.';
const SIGNED_OUT =
    'Je bent niet meer ingelogd. Log opnieuw in en probeer het nog een keer.';

const ALLERGEN = cn(
    toggleVariants(),
    'relative mb-0 cursor-pointer has-data-checked:bg-primary-950 has-data-checked:text-white has-data-checked:[&>svg]:block has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-(--focus-ring)',
);

interface AllergenSettingsProps {
    readonly allergens: readonly Term[];
    readonly own: OwnAllergens;
}

export function AllergenSettings({ allergens, own }: AllergenSettingsProps) {
    const id = useId();
    const { keepAllergens } = useVisitor();
    const consentBox = useRef<HTMLButtonElement>(null);
    const title = useRef<HTMLHeadingElement>(null);
    const [consent, setConsent] = useState(own.consent);
    const [chosenIds, setChosenIds] = useState<readonly Id[]>(() =>
        own.allergens.map((allergen) => allergen.id),
    );
    const [hasAgreed, setHasAgreed] = useState(false);
    const [isConsentMissing, setIsConsentMissing] = useState(false);
    const [isSending, startSending] = useTransition();
    const hasConsent = consent === AllergenConsent.Given;
    const mayWithdraw = consent !== AllergenConsent.None;

    function send(wish: SaveAllergensInput): void {
        startSending(async () => {
            const answer = await answerInTime(() => submitAllergens(wish));
            if (typeof answer === 'string') {
                showMessage({ kind: MessageType.Error, text: answer });
                return;
            }
            if (isProblem(answer)) {
                showMessage({
                    kind: MessageType.Error,
                    text:
                        answer.code === ProblemCode.NotAllowed
                            ? SIGNED_OUT
                            : GENERAL_FAULT,
                });
                return;
            }
            setConsent(answer.consent);
            setChosenIds(answer.allergens.map((allergen) => allergen.id));
            setHasAgreed(false);
            keepAllergens(answer.allergens);
            showMessage({
                kind: MessageType.Success,
                text: wish.consent ? SAVED : WITHDRAWN,
            });
            if (!wish.consent) {
                title.current?.focus({ preventScroll: true });
            }
        });
    }

    function save(event: FormEvent): void {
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
            consentText: `${CONSENT_QUESTION} ${CONSENT_NOTE}`,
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
                    Allergieën
                </PartTitle>
                <p className={PART_TEXT} id={`${id}-text`}>
                    Selecteer welke allergenen we voor jou moeten vermijden bij
                    aanbevelingen en bestellingen.
                </p>
            </div>
            <form
                aria-busy={isSending}
                className="grid gap-space-20"
                method="post"
                noValidate
                onSubmit={save}
            >
                {!hasConsent && (
                    <Field
                        invalid={isConsentMissing}
                        orientation="horizontal"
                    >
                        <Checkbox
                            aria-describedby={`${id}-note`}
                            aria-invalid={isConsentMissing}
                            checked={hasAgreed}
                            id={`${id}-consent`}
                            onCheckedChange={(isChecked) => {
                                setHasAgreed(isChecked);
                                setIsConsentMissing(false);
                            }}
                            ref={consentBox}
                        />
                        <FieldContent>
                            <FieldLabel htmlFor={`${id}-consent`}>
                                {CONSENT_QUESTION}
                            </FieldLabel>
                            <FieldDescription id={`${id}-note`}>
                                {CONSENT_NOTE}
                            </FieldDescription>
                            {isConsentMissing && (
                                <FieldError>{CONSENT_MISSING}</FieldError>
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
                            <Icon name={IconName.Check} />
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
                <div className="flex flex-wrap items-center gap-space-12">
                    <Button
                        aria-disabled={isSending}
                        type="submit"
                        variant="dark"
                    >
                        Allergenen opslaan
                    </Button>
                    {mayWithdraw && (
                        <Button
                            aria-disabled={isSending}
                            onClick={() => {
                                if (!isSending) {
                                    send({ consent: false });
                                }
                            }}
                            variant="secondary"
                        >
                            Toestemming intrekken
                        </Button>
                    )}
                </div>
            </form>
        </AccountPart>
    );
}

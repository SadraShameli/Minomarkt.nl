'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Term } from '@minomarkt/shared/shapes/choices';
import type {
    OwnAllergens,
    SaveAllergensInput,
} from '@minomarkt/shared/shapes/own-dishes';
import { AllergenConsent } from '@minomarkt/shared/values/people';
import { useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type SubmitEvent, useId, useRef, useState } from 'react';

import { LeaveQuestion } from '~/components/leave-question';
import { MessageType, showMessage } from '~/components/messages';
import { Button } from '~/components/ui/button';
import { Checkbox } from '~/components/ui/checkbox';
import { Label } from '~/components/ui/label';
import { toggleVariants } from '~/components/ui/toggle';
import {
    AccountPart,
    PART_TEXT,
    PartTitle,
} from '~/features/account/account-part';
import { submitAllergens } from '~/features/account/server/actions';
import { useOwnChange } from '~/features/account/use-own-change';
import { ownAllergens } from '~/features/menu/visitor-query';
import { cn } from '~/lib/utils';

import { useAllergenFault } from './use-allergen-fault';

const ALLERGEN = cn(
    toggleVariants(),
    'relative mb-0 h-auto min-h-size-44-48 shrink cursor-pointer py-1.5 leading-[1.15] whitespace-normal has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-(--focus-ring) has-data-checked:bg-primary-950 has-data-checked:text-white has-data-checked:hover:bg-primary-950 has-data-checked:[&>svg]:block',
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
    const client = useQueryClient();
    const locale = useLocale();
    const t = useTranslations('account.allergens');
    const refusalText = useAllergenFault();
    const id = useId();
    const title = useRef<HTMLHeadingElement>(null);
    const savedIds = own.allergens.map((allergen) => allergen.id);
    const [chosen, setChosen] = useState<readonly Id[] | null>(null);
    const chosenIds = chosen ?? savedIds;
    const [isAgreeing, setIsAgreeing] = useState(false);
    const isChanged =
        chosenIds.length !== savedIds.length ||
        chosenIds.some((chosenId) => !savedIds.includes(chosenId));
    const mayWithdraw = own.consent !== AllergenConsent.None;

    const { change, isBusy: isSending } = useOwnChange({
        ask: (wish: SaveAllergensInput) => submitAllergens(wish, customerId),
        name: 'allergens',
        onDone: (answer, { consent }) => {
            client.setQueryData(
                ownAllergens(customerId, locale).queryKey,
                answer,
            );
            setChosen(null);
            showMessage({
                kind: MessageType.Success,
                text: consent ? t('saved') : t('removed'),
            });
            if (!consent) {
                title.current?.focus({ preventScroll: true });
            }
        },
        onRefused: (refusal) => {
            showMessage({
                kind: MessageType.Error,
                text: refusalText(refusal),
            });
            return true;
        },
        owner: customerId,
        touches: [],
    });

    function send(wish: SaveAllergensInput): void {
        setIsAgreeing(wish.consent);
        change(wish);
    }

    function save(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        if (!isSending) {
            send({
                allergenIds: [...chosenIds],
                consent: true,
                consentText: t('text'),
            });
        }
    }

    function choose(allergenId: Id, isChosen: boolean): void {
        setChosen(
            isChosen
                ? [...chosenIds, allergenId]
                : chosenIds.filter((known) => known !== allergenId),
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
                                aria-label={allergen.name}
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

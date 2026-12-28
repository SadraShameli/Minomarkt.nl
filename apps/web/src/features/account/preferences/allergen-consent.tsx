'use client';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Term } from '@minomarkt/shared/shapes/choices';
import type { SaveAllergensInput } from '@minomarkt/shared/shapes/own-dishes';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';

import { MessageType, showMessage } from '~/components/messages';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardFooter, CardTitle } from '~/components/ui/card';
import { usePageOwner } from '~/features/account/frame/page-owner';
import { submitAllergens } from '~/features/account/server/actions';
import { useVisitor } from '~/features/menu';
import { answerInTime } from '~/lib/answer-in-time';
import { useRouter } from '~/lib/i18n/navigation';
import { nameList } from '~/lib/name-list';

import { useAllergenFault } from './use-allergen-fault';

function focusPageTitle(): void {
    const title = document.querySelector<HTMLElement>('main h1');
    if (title) {
        title.tabIndex = -1;
        title.focus({ preventScroll: true });
    }
}

interface AllergenConsentProps {
    readonly allergens: readonly Term[];
    readonly customerId: Id;
}

export function AllergenConsentCard({
    allergens,
    customerId,
}: AllergenConsentProps) {
    const id = useId();
    const t = useTranslations('account.allergens');
    const locale = useLocale();
    const refusalText = useAllergenFault();
    const router = useRouter();
    const { keepAllergens } = useVisitor();
    const pageOwner = usePageOwner();
    const [isAnswered, setIsAnswered] = useState(false);
    const [isAgreeing, setIsAgreeing] = useState(false);
    const [isSending, startSending] = useTransition();
    const title = t('questionTitle');
    const text = t('question', {
        names: nameList(
            allergens.map(({ name }) => name),
            locale,
        ),
    });
    const yes: SaveAllergensInput = {
        allergenIds: allergens.map((allergen) => allergen.id),
        consent: true,
        consentText: `${title} ${text}`,
    };

    function answer(wish: SaveAllergensInput): void {
        if (isSending) {
            return;
        }
        setIsAgreeing(wish.consent);
        startSending(async () => {
            const saved = await answerInTime(() =>
                submitAllergens(wish, customerId),
            );
            if (typeof saved === 'string' || isProblem(saved)) {
                showMessage({
                    kind: MessageType.Error,
                    text:
                        typeof saved === 'string' ? saved : refusalText(saved),
                });
                return;
            }
            keepAllergens(saved.allergens);
            showMessage({
                kind: MessageType.Success,
                text: wish.consent ? t('kept') : t('removed'),
            });
            focusPageTitle();
            setIsAnswered(true);
            router.refresh();
        });
    }

    if (isAnswered || pageOwner !== customerId) {
        return null;
    }

    return (
        <Card
            aria-busy={isSending}
            aria-labelledby={id}
            className="mb-space-20-24 [--focus-ring:var(--color-primary-700)]"
            role="region"
            size="sm"
        >
            <CardTitle>
                <h2 id={id}>{title}</h2>
            </CardTitle>
            <CardContent className="max-w-[46em] text-pretty">
                {text}
            </CardContent>
            <CardFooter className="grid gap-space-11-12 min-[481px]:grid-cols-2 desktop:w-fit">
                <Button
                    aria-busy={isSending && isAgreeing}
                    aria-disabled={isSending}
                    onClick={() => answer(yes)}
                    variant="dark"
                >
                    {t('yes')}
                </Button>
                <Button
                    aria-busy={isSending && !isAgreeing}
                    aria-disabled={isSending}
                    onClick={() => answer({ consent: false })}
                    variant="dark"
                >
                    {t('no')}
                </Button>
            </CardFooter>
        </Card>
    );
}

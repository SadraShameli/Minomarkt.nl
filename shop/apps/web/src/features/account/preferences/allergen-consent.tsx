'use client';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Term } from '@minomarkt/shared/shapes/choices';
import type { SaveAllergensInput } from '@minomarkt/shared/shapes/own-dishes';
import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';

import { MessageType, showMessage } from '~/components/messages';
import { NativeForm } from '~/components/page/native-form';
import { Button } from '~/components/ui/button';
import {
    Card,
    CardContent,
    CardFooter,
    CardTitle,
} from '~/components/ui/card';
import { submitAllergens } from '~/features/dish/allergen-action';
import { refusalText } from '~/features/dish/allergen-texts';
import { useVisitor } from '~/features/menu';
import { answerInTime } from '~/lib/answer-in-time';

import { answerAllergensWithoutScripts } from './allergens-without-scripts';

const TITLE = 'Mogen we je allergenen bewaren?';
const KEPT = 'Je allergenen blijven bewaard.';
const REMOVED = 'Je allergenen zijn verwijderd. We waarschuwen je niet meer.';

function questionText(allergens: readonly Term[]): string {
    const names = allergens.map(({ name }) => name).join(', ');
    return `Je hebt eerder opgeslagen dat je dit wilt vermijden: ${names}. We waarschuwen je bij gerechten waar dit in zit. Dit zijn gezondheidsgegevens, daarom vragen we je toestemming. Je kunt die altijd intrekken bij je voorkeuren.`;
}

function focusPageTitle(): void {
    const title = document.querySelector<HTMLElement>('main h1');
    if (title) {
        title.tabIndex = -1;
        title.focus({ preventScroll: true });
    }
}

interface AllergenConsentProps {
    readonly allergens: readonly Term[];
}

export function AllergenConsentCard({ allergens }: AllergenConsentProps) {
    const id = useId();
    const router = useRouter();
    const { keepAllergens } = useVisitor();
    const [isAnswered, setIsAnswered] = useState(false);
    const [isSending, startSending] = useTransition();
    const text = questionText(allergens);
    const yes: SaveAllergensInput = {
        allergenIds: allergens.map((allergen) => allergen.id),
        consent: true,
        consentText: `${TITLE} ${text}`,
    };
    const no: SaveAllergensInput = { consent: false };

    function answer(wish: SaveAllergensInput): void {
        if (isSending) {
            return;
        }
        startSending(async () => {
            const saved = await answerInTime(() => submitAllergens(wish));
            if (typeof saved === 'string' || isProblem(saved)) {
                showMessage({
                    kind: MessageType.Error,
                    text:
                        typeof saved === 'string'
                            ? saved
                            : refusalText(saved),
                });
                return;
            }
            keepAllergens(saved.allergens);
            showMessage({
                kind: MessageType.Success,
                text: wish.consent ? KEPT : REMOVED,
            });
            focusPageTitle();
            setIsAnswered(true);
            router.refresh();
        });
    }

    if (isAnswered) {
        return null;
    }

    return (
        <Card
            aria-busy={isSending}
            aria-labelledby={id}
            className="mb-space-24 [--focus-ring:var(--color-primary-700)]"
            role="region"
            size="sm"
        >
            <CardTitle>
                <h2 id={id}>{TITLE}</h2>
            </CardTitle>
            <CardContent className="max-w-[46em] text-pretty">
                {text}
            </CardContent>
            <CardFooter className="grid gap-space-12 min-[481px]:grid-cols-2 desktop:w-fit">
                <NativeForm
                    action={answerAllergensWithoutScripts.bind(
                        null,
                        yes,
                        KEPT,
                    )}
                    onSend={() => answer(yes)}
                >
                    <Button
                        aria-disabled={isSending}
                        type="submit"
                        variant="dark"
                    >
                        Ja, bewaar ze
                    </Button>
                </NativeForm>
                <NativeForm
                    action={answerAllergensWithoutScripts.bind(
                        null,
                        no,
                        REMOVED,
                    )}
                    onSend={() => answer(no)}
                >
                    <Button
                        aria-disabled={isSending}
                        type="submit"
                        variant="dark"
                    >
                        Nee, verwijder ze
                    </Button>
                </NativeForm>
            </CardFooter>
        </Card>
    );
}

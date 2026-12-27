'use client';

import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability, TermKind } from '@minomarkt/shared/values/catalogue';
import { Calendar, ExclamationMark, type LucideIcon } from 'lucide-react';

import { BareInfo } from '~/components/icons';
import {
    Alert,
    AlertContent,
    AlertDescription,
    AlertTitle,
} from '~/components/ui/alert';

import {
    type DishState,
    orderUntilText,
    preorderTitle,
} from './availability-badge';
import { useVisitor } from './visitor';

type DishWithAllergens = Pick<DishCard, 'allergensChecked' | 'terms'>;

interface NoticeProps {
    readonly icon: LucideIcon;
    readonly text?: string | null;
    readonly title: string;
}

const inWords = new Intl.ListFormat('nl-NL', { type: 'conjunction' });

export function conflictTitle(names: readonly string[]): string {
    return `Bevat ${inWords.format(names).toLocaleLowerCase('nl-NL')}`;
}

function Notice({ icon: Icon, text, title }: NoticeProps) {
    return (
        <Alert className="w-full items-center gap-space-11-12 rounded-none bg-transparent p-0 text-16-17 leading-[1.25] desktop:gap-space-11-12 desktop:rounded-none desktop:p-0 desktop:text-16-17 [&>svg]:size-9 [&>svg]:bg-primary-700 [&>svg]:stroke-[2.6] [&>svg]:p-2">
            <Icon />
            <AlertContent className="gap-0">
                <AlertTitle>{title}</AlertTitle>
                {text && (
                    <AlertDescription className="text-[15px] font-normal">
                        {text}
                    </AlertDescription>
                )}
            </AlertContent>
        </Alert>
    );
}

interface DishNoticesProps {
    readonly dish: DishState & DishWithAllergens;
    readonly saysSoldOut?: boolean;
}

export function DishNotices({ dish, saysSoldOut = true }: DishNoticesProps) {
    const conflicts = useVisitor().conflictsOf(dish);
    const preorder = preorderTitle(dish);

    return (
        <>
            {conflicts.length > 0 && (
                <Notice
                    icon={ExclamationMark}
                    text="Je wilt dit vermijden"
                    title={conflictTitle(conflicts)}
                />
            )}
            {preorder !== null && (
                <Notice
                    icon={Calendar}
                    text={orderUntilText(dish)}
                    title={preorder}
                />
            )}
            {saysSoldOut && dish.availability === DishAvailability.SoldOut && (
                <Notice icon={ExclamationMark} title="Niet op voorraad" />
            )}
            {!dish.allergensChecked && (
                <Notice
                    icon={BareInfo}
                    text="Vraag het ons voor je bestelt."
                    title="De allergenen van dit gerecht zijn nog niet gecontroleerd."
                />
            )}
        </>
    );
}

export function DishAllergens({ dish }: { readonly dish: DishWithAllergens }) {
    const names = dish.terms
        .filter(({ kind }) => kind === TermKind.Allergen)
        .map(({ name }) => name);
    if (names.length === 0 && !dish.allergensChecked) {
        return null;
    }

    return (
        <p>
            <strong className="font-bold">Allergenen:</strong>{' '}
            {names.length > 0
                ? names.join(', ')
                : 'geen van de 14 wettelijke allergenen.'}
        </p>
    );
}

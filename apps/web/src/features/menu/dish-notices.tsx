'use client';

import { conjunctionText } from '@minomarkt/shared/format';
import { DishAvailability, TermKind } from '@minomarkt/shared/values/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';
import { Calendar, ExclamationMark, type LucideIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import {
    Alert,
    AlertContent,
    AlertDescription,
    AlertTitle,
} from '~/components/ui/alert';
import type { Translator } from '~/lib/i18n/translator';
import { inSentence } from '~/lib/in-sentence';
import { nameList } from '~/lib/name-list';

import {
    type DishState,
    orderUntilText,
    preorderTitle,
} from './availability-badge';
import { useDishNow } from './menu-now';
import type { ShownDish } from './shown-dish';
import { useVisitor } from './visitor';

type DishWithAllergens = Pick<ShownDish, 'terms'>;

interface NoticeProps {
    readonly icon: LucideIcon;
    readonly text?: string | null;
    readonly title: string;
}

export function conflictNames(
    names: readonly string[],
    locale: Locale,
): string {
    return inSentence(conjunctionText(names, locale), locale);
}

export function conflictTitle(
    names: readonly string[],
    t: Translator<'common'>,
    locale: Locale,
): string {
    return t('dish.contains', { names: conflictNames(names, locale) });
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
    readonly dish: DishState & DishWithAllergens & Pick<ShownDish, 'id'>;
    readonly saysSoldOut?: boolean;
}

export function DishNotices({
    dish: shown,
    saysSoldOut = true,
}: DishNoticesProps) {
    const t = useTranslations('common');
    const dish = useDishNow(shown);
    const locale = useLocale();
    const conflicts = useVisitor().conflictsOf(dish);
    const preorder = preorderTitle(dish, t, locale);

    return (
        <>
            {conflicts.length > 0 && (
                <Notice
                    icon={ExclamationMark}
                    text={t('dish.avoided')}
                    title={conflictTitle(conflicts, t, locale)}
                />
            )}
            {preorder !== null && (
                <Notice
                    icon={Calendar}
                    text={orderUntilText(dish, t, locale)}
                    title={preorder}
                />
            )}
            {saysSoldOut && dish.availability === DishAvailability.SoldOut && (
                <Notice icon={ExclamationMark} title={t('dish.outOfStock')} />
            )}
        </>
    );
}

export function DishAllergens({ dish }: { readonly dish: DishWithAllergens }) {
    const t = useTranslations('common.dish');
    const locale = useLocale();
    const names = dish.terms
        .filter(({ kind }) => kind === TermKind.Allergen)
        .map(({ name }) => name);
    if (names.length === 0) {
        return null;
    }

    return (
        <p>
            <strong className="font-bold">{t('allergens')}</strong>{' '}
            {nameList(names, locale)}
        </p>
    );
}

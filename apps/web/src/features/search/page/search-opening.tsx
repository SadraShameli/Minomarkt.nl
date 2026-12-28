'use client';

import { localizedPath } from '@minomarkt/shared/locale-path';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';

import { DrawingName } from '~/components/drawings/names';
import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import type { MotionStyle } from '~/components/motion/timing';
import { ListStep, useList } from '~/components/page/list';
import { Panel, PanelTone } from '~/components/page/panels';
import { Trail } from '~/components/page/trail';
import { FieldLook } from '~/features/search/field-look';
import type { SearchData } from '~/features/search/search-data';
import { SearchField } from '~/features/search/search-field';
import type { SuggestedAnswer } from '~/features/search/search-suggestions';
import { Link } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';

import { mostDrawn } from './dish-drawing';
import { Magnifier } from './magnifier';
import { searchAddress } from './search-address';
import { typedAddress } from './typed-address';
import { useTypedWords } from './typed-words';

const CHOICES = ['kapsalon', 'pizza', 'burger', 'catering'] as const;

const [TRAIL_BEAT, STATUS_BEAT, ...CHOICE_BEATS] = beatsOf([
    EntranceEffect.Rise,
    EntranceEffect.Rise,
    ...CHOICES.map(() => EntranceEffect.Rise),
]);

const EXAMPLES = [
    { drawing: DrawingName.Kapsalon, name: 'kapsalon' },
    { drawing: DrawingName.Burger, name: 'burger' },
    { drawing: DrawingName.TurkishPizza, name: 'turkishPizza' },
    { drawing: DrawingName.Salad, name: 'salad' },
    { drawing: DrawingName.DishBaklava, name: 'baklava' },
    { drawing: DrawingName.DishWrap, name: 'sandwich' },
] as const;

export interface SearchOpeningProps extends Pick<
    SearchData,
    'list' | 'prices'
> {
    readonly drawing: DrawingName;
    readonly drawings: Readonly<Record<string, DrawingName>>;
    readonly status: string;
    readonly word: string;
}

function longestWordIn(status: string): number {
    return Math.max(...status.split(' ').map(({ length }) => length));
}

export function SearchOpening({
    drawing: firstDrawing,
    drawings,
    list,
    prices,
    status,
    word,
}: SearchOpeningProps) {
    const locale = useLocale();
    const { move } = useList();
    const common = useTranslations('common');
    const t = useTranslations('search');
    const examples = useMemo(
        () => EXAMPLES.map(({ name }) => t(`words.${name}`)),
        [t],
    );
    const [suggested, setSuggested] = useState<DrawingName | null>(null);
    const [shakes, setShakes] = useState(0);
    const placeholder = useTypedWords({
        isOn: word === '',
        onWord: (place) => setSuggested(EXAMPLES[place]?.drawing ?? null),
        start: t('action'),
        words: examples,
    });
    const letters: MotionStyle = {
        '--letters': String(longestWordIn(status)),
    };

    function follow({ dishIds, found, word: typed }: SuggestedAnswer): void {
        if (typed === '') {
            return;
        }
        if (typed === word) {
            setSuggested(null);
            return;
        }
        if (found === 0) {
            setSuggested(DrawingName.EmptyPlate);
            setShakes((count) => count + 1);
            return;
        }
        setSuggested(
            mostDrawn(
                dishIds.map((id) => drawings[id] ?? DrawingName.DishPlatter),
            ),
        );
    }

    return (
        <Panel
            className="grid grid-cols-[minmax(0,1fr)_var(--magnifier-size)] gap-x-[11px] gap-y-0 overflow-x-clip pb-0 [--magnifier-size:128px] last:pb-0 max-[379px]:[--magnifier-size:106px] max-[349px]:[--magnifier-size:76px] desktop:items-end desktop:gap-x-[clamp(32px,5vw,88px)] desktop:[--magnifier-size:clamp(220px,min(24vw,42svh),340px)]"
            tone={PanelTone.Dark}
        >
            <div className="contents desktop:block desktop:min-w-0 desktop:self-start desktop:pb-22 low:pb-16">
                <Trail
                    beat={TRAIL_BEAT}
                    className="col-span-full"
                    links={[
                        { title: common('home'), url: routes.home },
                        { title: t('action') },
                    ]}
                />
                <form
                    action={localizedPath(routes.search, locale)}
                    className="relative col-span-full mt-3 scroll-mt-[77px] desktop:mt-7 low:mt-3"
                    method="get"
                    onSubmit={(event) => {
                        event.preventDefault();
                        move(typedAddress(event.currentTarget), ListStep.New);
                    }}
                    role="search"
                >
                    <SearchField
                        emptyText={t('noResults')}
                        label={t('onSite')}
                        list={list}
                        look={FieldLook.Page}
                        onAnswer={follow}
                        placeholder={placeholder}
                        prices={prices}
                        startWord={word}
                    />
                </form>
                <div className="@container mt-5 pb-[37px] desktop:mt-9 desktop:pb-0 smallest:mt-3 smallest:pb-[26px] low:mt-6">
                    <Enter
                        beat={STATUS_BEAT}
                        className="line-clamp-3 text-[length:max(14px,min(22px,100cqi/(0.56*max(1,var(--letters)))))] leading-[1.15] font-bold tracking-[-0.02em] text-balance wrap-anywhere desktop:text-[length:max(20px,min(clamp(26px,2.2vw,32px),100cqi/(0.56*max(1,var(--letters)))))] rtl:-mb-[0.16em] rtl:pb-[0.16em]"
                        effect={EntranceEffect.Rise}
                        render={<h1 />}
                        style={letters}
                    >
                        <span aria-atomic aria-live="polite">
                            {status}
                        </span>
                    </Enter>
                    {word === '' && (
                        <ul
                            aria-label={t('tryWord')}
                            className="mt-4 flex flex-wrap gap-2 desktop:mt-6 desktop:gap-2.5 smallest:mt-[11px]"
                        >
                            {CHOICES.map((choice, index) => (
                                <Enter
                                    beat={CHOICE_BEATS[index]}
                                    effect={EntranceEffect.Rise}
                                    key={choice}
                                    render={<li />}
                                >
                                    <Link
                                        className="inline-flex h-size-44-48 items-center rounded-pill bg-primary-100 px-[15px] text-[16px] font-bold text-primary-950 transition-colors hover:bg-primary-300 max-[379px]:px-[11px] desktop:px-5 desktop:text-[18px]"
                                        href={searchAddress({
                                            word: t(`words.${choice}`),
                                        })}
                                        onNavigate={(event) => {
                                            event.preventDefault();
                                            move(
                                                searchAddress({
                                                    word: t(`words.${choice}`),
                                                }),
                                                ListStep.New,
                                            );
                                        }}
                                        prefetch={false}
                                    >
                                        {t(`words.${choice}`)}
                                    </Link>
                                </Enter>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
            <Magnifier name={suggested ?? firstDrawing} shakes={shakes} />
        </Panel>
    );
}

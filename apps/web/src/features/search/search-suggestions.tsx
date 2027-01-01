'use client';

import { ListGroup } from '@minomarkt/shared/values/search';
import { useTranslations } from 'next-intl';
import {
    createRef,
    type RefObject,
    useEffect,
    useEffectEvent,
    useId,
    useMemo,
    useRef,
    useState,
} from 'react';
import {
    Configure,
    InstantSearch,
    InstantSearchSSRProvider,
    useHits,
    useInstantSearch,
    useSearchBox,
} from 'react-instantsearch';

import { hasReducedMotion } from '~/components/motion/reduced';
import type { MotionStyle } from '~/components/motion/timing';
import {
    Combobox,
    ComboboxContent,
    ComboboxInput,
} from '~/components/ui/combobox';
import { measureTypedWord } from '~/features/measuring';
import { Parameter } from '~/lib/parameters';
import { cn } from '~/lib/utils';

import { ClearButton, FieldLook, inputLook, SearchSign } from './field-look';
import { searchAddress } from './page/search-address';
import { followSearchClicks, type SearchClicks } from './search-clicks';
import { HITS_IN_FIELD, makeSearchClient } from './search-client';
import type { ListAtAlgolia } from './server/search-algolia';
import {
    groupSuggestions,
    type Suggestion,
    type SuggestionGroup,
    suggestionsFrom,
} from './suggestion-groups';
import {
    SuggestionList,
    SuggestionLook,
    type SuggestionPrices,
} from './suggestion-list';

const LIST = 'site';
const SHOWN_BEFORE_SCRIPTS = {};
const TYPING_PAUSE_MS = 200;
const WAITING_AFTER_MS = 150;
const PHONE = '(width < 768px)';
const NO_FAVOURITES: readonly Suggestion[] = [];
const SIGN_THAT_COUNTS = /[\p{Letter}\p{Number}]/u;

export interface SuggestedAnswer {
    readonly dishIds: readonly string[];
    readonly found: number;
    readonly word: string;
}

export interface SearchSuggestionsProps {
    readonly className?: string;
    readonly emptyText: string;
    readonly favourites?: readonly Suggestion[];
    readonly hasFocus?: boolean;
    readonly label: string;
    readonly list: ListAtAlgolia | null;
    readonly listSide?: 'bottom' | 'top';
    readonly look: FieldLook;
    readonly onAnswer?: (answer: SuggestedAnswer) => void;
    readonly placeholder?: string;
    readonly prices: SuggestionPrices;
    readonly scroller?: RefObject<HTMLElement | null>;
    readonly startWord?: string;
}

interface FieldProps extends Omit<SearchSuggestionsProps, 'list'> {
    readonly clicks: RefObject<SearchClicks | null>;
}

function SuggestionField({
    className,
    clicks,
    emptyText,
    favourites = NO_FAVOURITES,
    hasFocus = false,
    label,
    listSide,
    look,
    onAnswer,
    placeholder = label,
    prices,
    scroller,
    startWord = '',
}: FieldProps) {
    const t = useTranslations('search');
    const isPanel = look === FieldLook.Panel;
    const id = useId();
    const input = useRef<HTMLInputElement>(null);
    const pause = useRef<ReturnType<typeof setTimeout>>(undefined);
    const [word, setWord] = useState(startWord);
    const [isOpen, setIsOpen] = useState(false);
    const { refine } = useSearchBox();
    const { items: hits, results } = useHits({ escapeHTML: false });
    const { status } = useInstantSearch({ catchError: true });

    const asked = word.trim();
    const hasFailed = status === 'error';
    const isAnswered =
        hasFailed || (status === 'idle' && results?.query === asked);
    const isWaiting = asked !== '' && status === 'stalled';
    const suggestions = useMemo(() => suggestionsFrom(hits), [hits]);
    const groups = useMemo((): SuggestionGroup[] => {
        if (asked === '') {
            return favourites.length === 0
                ? []
                : [{ group: ListGroup.Dishes, items: favourites }];
        }
        return hasFailed
            ? []
            : groupSuggestions(suggestions, results?.query ?? '');
    }, [asked, favourites, hasFailed, results?.query, suggestions]);
    const hasNothing = asked !== '' && isAnswered && groups.length === 0;
    const failedOrEmpty = hasFailed ? t('failed') : emptyText;
    const spoken = hasNothing
        ? failedOrEmpty
        : asked !== '' &&
          isAnswered &&
          t('count', { count: suggestions.length });

    const letters: MotionStyle = {
        '--letters': String((word || placeholder).length),
    };

    useEffect(() => () => clearTimeout(pause.current), []);

    const takeFocus = useEffectEvent(() => {
        const field = input.current;
        if (hasFocus && field) {
            field.focus({ preventScroll: true });
            field.setSelectionRange(field.value.length, field.value.length);
        }
    });
    useEffect(() => takeFocus(), []);

    const tellAnswer = useEffectEvent(() =>
        onAnswer?.({
            dishIds: suggestions
                .filter(({ group }) => group === ListGroup.Dishes)
                .map((suggestion) => suggestion.id),
            found: suggestions.length,
            word: asked,
        }),
    );
    useEffect(() => {
        if (asked === '' || (isAnswered && !hasFailed)) {
            tellAnswer();
        }
    }, [asked, hasFailed, isAnswered]);

    const { index: listName, queryID: queryNumber } = results ?? {};
    useEffect(() => {
        if (listName && suggestions.length > 0) {
            clicks.current?.noteShown({
                ids: suggestions.map((suggestion) => suggestion.id),
                listName,
            });
        }
    }, [clicks, listName, queryNumber, suggestions]);

    function type(typed: string): void {
        setWord(typed);
        setIsOpen(typed.trim() !== '');
        measureTypedWord(typed);
        clearTimeout(pause.current);
        pause.current = setTimeout(
            () => refine(typed.trim()),
            typed.trim() === '' ? 0 : TYPING_PAUSE_MS,
        );
    }

    function showAnswer(): void {
        if (SIGN_THAT_COUNTS.test(asked)) {
            if (results?.query !== asked) {
                refine(asked);
            }
            setIsOpen(true);
        }
    }

    function comeBack(): void {
        if (look !== FieldLook.Page) {
            showAnswer();
        }
        if (!isPanel && window.matchMedia(PHONE).matches) {
            input.current?.closest('[data-slot=search-field]')?.scrollIntoView({
                behavior: hasReducedMotion() ? 'instant' : 'smooth',
                block: 'start',
            });
        }
    }

    function choose(suggestion: Suggestion): void {
        if (listName && queryNumber && asked !== '') {
            clicks.current?.noteClicked({
                id: suggestion.id,
                isDish: suggestion.group === ListGroup.Dishes,
                listName,
                place: suggestion.place,
                queryNumber,
            });
        }
    }

    const list = (
        <SuggestionList
            emptyText={hasNothing ? failedOrEmpty : null}
            groups={groups}
            isWaiting={isWaiting}
            look={isPanel ? SuggestionLook.Panel : SuggestionLook.Field}
            onChoose={choose}
            prices={prices}
            resultsAddress={
                asked === '' ? null : searchAddress({ word: asked })
            }
            scroller={scroller}
        />
    );

    return (
        <div
            className={cn('relative max-md:scroll-mt-below-87-100', className)}
            data-slot="search-field"
        >
            <label className="sr-only" htmlFor={id}>
                {label}
            </label>
            <Combobox<Suggestion>
                filter={null}
                id={id}
                inline={isPanel}
                inputValue={word}
                isItemEqualToValue={(one, other) => one.id === other.id}
                items={groups}
                itemToStringLabel={({ name }) => name}
                onInputValueChange={(typed, { reason }) => {
                    if (reason === 'input-change') {
                        type(typed);
                    }
                }}
                onOpenChange={(wantsOpen, { reason }) => {
                    if (!wantsOpen) {
                        setIsOpen(false);
                    } else if (reason !== 'input-change') {
                        showAnswer();
                    }
                }}
                open={
                    isPanel ||
                    (isOpen && (groups.length > 0 || hasNothing || isWaiting))
                }
                openOnInputClick={false}
                value={null}
            >
                <ComboboxInput
                    autoComplete="off"
                    className={inputLook(look)}
                    enterKeyHint="search"
                    name={Parameter.Word}
                    onFocus={comeBack}
                    placeholder={placeholder}
                    ref={input}
                    style={letters}
                    type="search"
                >
                    <SearchSign look={look} />
                    {word !== '' && (
                        <ClearButton
                            look={look}
                            onClear={() => {
                                type('');
                                input.current?.focus();
                            }}
                        />
                    )}
                </ComboboxInput>
                {isPanel ? (
                    <div className="mt-3 desktop:mt-6">{list}</div>
                ) : (
                    <ComboboxContent
                        className="overflow-clip rounded-xl p-0 desktop:rounded-corner-31-36"
                        data-search-tips=""
                        side={listSide}
                        sideOffset={12}
                    >
                        {list}
                    </ComboboxContent>
                )}
            </Combobox>
            <p aria-live="polite" className="sr-only" role="status">
                {spoken}
            </p>
        </div>
    );
}

function startSearch(list: ListAtAlgolia | null) {
    const clicks = createRef<SearchClicks>();
    const client = makeSearchClient({
        list,
        readVisitorToken: () => clicks.current?.readVisitorToken() ?? null,
    });
    return { clicks, client };
}

export function SearchSuggestions({ list, ...field }: SearchSuggestionsProps) {
    const [{ clicks: clicksRef, client }] = useState(() => startSearch(list));

    useEffect(() => {
        if (list === null) {
            return undefined;
        }
        const followed = followSearchClicks(list);
        clicksRef.current = followed;
        return () => {
            clicksRef.current = null;
            followed.stop();
        };
    }, [clicksRef, list]);

    return (
        <InstantSearchSSRProvider initialResults={SHOWN_BEFORE_SCRIPTS}>
            <InstantSearch
                future={{ preserveSharedStateOnUnmount: true }}
                indexName={LIST}
                searchClient={client}
                stalledSearchDelay={WAITING_AFTER_MS}
            >
                <Configure hitsPerPage={HITS_IN_FIELD} />
                <SuggestionField {...field} clicks={clicksRef} />
            </InstantSearch>
        </InstantSearchSSRProvider>
    );
}

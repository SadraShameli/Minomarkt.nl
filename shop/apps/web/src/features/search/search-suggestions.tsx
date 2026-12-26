'use client';

import { ListGroup } from '@minomarkt/shared/shapes/search';
import {
    type RefObject,
    useEffect,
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

import { Icon, IconName } from '~/components/icons';
import { hasReducedMotion } from '~/components/motion/reduced';
import {
    Combobox,
    ComboboxContent,
    ComboboxInput,
} from '~/components/ui/combobox';
import { InputGroupAddon, InputGroupButton } from '~/components/ui/input-group';
import { cn } from '~/lib/utils';

import type { ListAtAlgolia } from './server/search-algolia';

import { followSearchClicks, type SearchClicks } from './search-clicks';
import { HITS_IN_FIELD, makeSearchClient } from './search-client';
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
const SIGN_THAT_COUNTS = /[\p{Letter}\p{Number}]/u;

const FAILED_TEXT =
    'Zoeken lukt nu even niet. Probeer het zo nog eens, of kies een gerecht uit het menu.';

const PANEL_INPUT =
    'h-auto gap-[11px] rounded-none border-0 border-b-3 border-primary-950 bg-transparent pt-2 pb-space-12 hover:border-primary-950 has-[[data-slot=input-group-control]:focus-visible]:outline-0 desktop:gap-5 desktop:pt-0 [&_input]:min-h-touch [&_input]:px-0 [&_input]:text-[length:clamp(23px,7.1vw,25px)] [&_input]:leading-[1.2] [&_input]:font-extrabold [&_input]:tracking-[-0.03em] [&_input]:text-ellipsis desktop:[&_input]:text-[length:clamp(30px,4.4vw,64px)]';

export interface SearchSuggestionsProps {
    readonly className?: string;
    readonly emptyText: string;
    readonly favourites: readonly Suggestion[];
    readonly label: string;
    readonly list: ListAtAlgolia | null;
    readonly look: SuggestionLook;
    readonly prices: SuggestionPrices;
    readonly scroller?: RefObject<HTMLElement | null>;
    readonly startWord?: string;
}

interface FieldProps extends Omit<SearchSuggestionsProps, 'list'> {
    readonly clicks: RefObject<SearchClicks | null>;
}

function searchAddress(word: string): string {
    return `/?${new URLSearchParams({ s: word }).toString()}`;
}

function countText(count: number): string {
    return count === 1 ? '1 resultaat' : `${count} resultaten`;
}

function SuggestionField({
    className,
    clicks,
    emptyText,
    favourites,
    label,
    look,
    prices,
    scroller,
    startWord = '',
}: FieldProps) {
    const isPanel = look === SuggestionLook.Panel;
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
    const failedOrEmpty = hasFailed ? FAILED_TEXT : emptyText;
    const spoken = hasNothing
        ? failedOrEmpty
        : asked !== '' && isAnswered && countText(suggestions.length);

    useEffect(() => () => clearTimeout(pause.current), []);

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
        clearTimeout(pause.current);
        pause.current = setTimeout(
            () => refine(typed.trim()),
            typed.trim() === '' ? 0 : TYPING_PAUSE_MS,
        );
    }

    function comeBack(): void {
        if (asked !== '' && SIGN_THAT_COUNTS.test(asked)) {
            if (results?.query !== asked) {
                refine(asked);
            }
            setIsOpen(true);
        }
        if (!isPanel && window.matchMedia(PHONE).matches) {
            input.current
                ?.closest('[data-slot=search-field]')
                ?.scrollIntoView({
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
            look={look}
            onChoose={choose}
            prices={prices}
            resultsAddress={asked === '' ? null : searchAddress(asked)}
            scroller={scroller}
        />
    );

    return (
        <div
            className={cn(
                'relative max-md:scroll-mt-below-100',
                className,
            )}
            data-slot="search-field"
        >
            <label className="sr-only" htmlFor={id}>
                {label}
            </label>
            <Combobox<Suggestion>
                filter={null}
                id={id}
                inline={isPanel}
                inputRef={input}
                inputValue={word}
                isItemEqualToValue={(one, other) => one.id === other.id}
                items={groups}
                itemToStringLabel={({ name }) => name}
                onInputValueChange={(typed, { reason }) => {
                    if (reason === 'input-change') {
                        type(typed);
                    }
                }}
                onOpenChange={(wantsOpen) =>
                    setIsOpen(wantsOpen && asked !== '')
                }
                open={
                    isPanel ||
                    (isOpen &&
                        (groups.length > 0 || hasNothing || isWaiting))
                }
                openOnInputClick={false}
                value={null}
            >
                <ComboboxInput
                    autoComplete="off"
                    className={cn(
                        '[&_input::-webkit-search-cancel-button]:hidden',
                        isPanel && PANEL_INPUT,
                    )}
                    enterKeyHint="search"
                    name="s"
                    onFocus={comeBack}
                    placeholder={label}
                    showTrigger={false}
                    type="search"
                >
                    {isPanel && (
                        <InputGroupAddon className="p-0">
                            <Icon
                                className="size-6.5 desktop:size-10"
                                name={IconName.Search}
                            />
                        </InputGroupAddon>
                    )}
                    {(word !== '' || !isPanel) && (
                        <InputGroupAddon align="inline-end">
                            {word === '' ? (
                                <Icon name={IconName.Search} />
                            ) : (
                                <InputGroupButton
                                    aria-label="Zoekterm wissen"
                                    onClick={() => {
                                        type('');
                                        input.current?.focus();
                                    }}
                                    size={isPanel ? 'sm' : 'icon-xs'}
                                >
                                    {isPanel ? (
                                        <span className="link-line">
                                            Wissen
                                        </span>
                                    ) : (
                                        <Icon name={IconName.Close} />
                                    )}
                                </InputGroupButton>
                            )}
                        </InputGroupAddon>
                    )}
                </ComboboxInput>
                {isPanel ? (
                    <div className="mt-3 desktop:mt-6">{list}</div>
                ) : (
                    <ComboboxContent
                        className="overflow-clip rounded-xl p-0 desktop:rounded-corner-36"
                        data-search-tips=""
                        sideOffset={12}
                    >
                        {list}
                    </ComboboxContent>
                )}
            </Combobox>
            <p className="sr-only" role="status">
                {spoken}
            </p>
        </div>
    );
}

export function SearchSuggestions({ list, ...field }: SearchSuggestionsProps) {
    const clicks = useRef<SearchClicks | null>(null);
    const [client] = useState(() =>
        makeSearchClient({
            list,
            readVisitorToken: () => clicks.current?.readVisitorToken() ?? null,
        }),
    );

    useEffect(() => {
        if (list === null) {
            return undefined;
        }
        const followed = followSearchClicks(list);
        clicks.current = followed;
        return () => {
            clicks.current = null;
            followed.stop();
        };
    }, [list]);

    return (
        <InstantSearchSSRProvider initialResults={SHOWN_BEFORE_SCRIPTS}>
            <InstantSearch
                future={{ preserveSharedStateOnUnmount: true }}
                indexName={LIST}
                searchClient={client}
                stalledSearchDelay={WAITING_AFTER_MS}
            >
                <Configure hitsPerPage={HITS_IN_FIELD} />
                <SuggestionField {...field} clicks={clicks} />
            </InstantSearch>
        </InstantSearchSSRProvider>
    );
}

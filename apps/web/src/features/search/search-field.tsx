'use client';

import {
    type ComponentType,
    useEffect,
    useEffectEvent,
    useId,
    useRef,
    useState,
} from 'react';
import { flushSync } from 'react-dom';

import { showMissingPart } from '~/components/messages';
import type { MotionStyle } from '~/components/motion/timing';
import { InputGroup, InputGroupInput } from '~/components/ui/input-group';
import { Parameter } from '~/lib/parameters';

import { ClearButton, inputLook, SearchSign } from './field-look';
import type { SearchSuggestionsProps } from './search-suggestions';

interface SearchFieldProps extends SearchSuggestionsProps {
    readonly loadsAtOnce?: boolean;
}

type Loaded = ComponentType<SearchSuggestionsProps>;

export function SearchField({
    loadsAtOnce = false,
    ...props
}: SearchFieldProps) {
    const {
        className,
        hasFocus,
        label,
        look,
        placeholder,
        startWord = '',
    } = props;
    const id = useId();
    const input = useRef<HTMLInputElement>(null);
    const isLoading = useRef(false);
    const [loaded, setLoaded] = useState<{
        readonly hasFocus: boolean;
        readonly Suggestions: Loaded;
        readonly word: string;
    } | null>(null);
    const [word, setWord] = useState(startWord);
    const letters: MotionStyle = {
        '--letters': String((word || placeholder || label).length),
    };

    async function load(): Promise<void> {
        if (isLoading.current) {
            return;
        }
        isLoading.current = true;
        try {
            const { SearchSuggestions } = await import('./search-suggestions');
            flushSync(() => {
                setLoaded({
                    hasFocus: document.activeElement === input.current,
                    Suggestions: SearchSuggestions,
                    word: input.current?.value ?? '',
                });
            });
        } catch (error) {
            reportError(error);
            isLoading.current = false;
            showMissingPart();
        }
    }

    const start = useEffectEvent(() => {
        if (hasFocus) {
            input.current?.focus({ preventScroll: true });
        }
        if (loadsAtOnce || document.activeElement === input.current) {
            void load();
        }
    });
    useEffect(() => start(), []);

    if (loaded !== null) {
        const { Suggestions } = loaded;
        return (
            <Suggestions
                {...props}
                hasFocus={loaded.hasFocus}
                startWord={loaded.word}
            />
        );
    }

    return (
        <div
            className={className}
            data-slot="search-field"
            onFocus={() => void load()}
            onPointerEnter={() => void load()}
        >
            <label className="sr-only" htmlFor={id}>
                {label}
            </label>
            <InputGroup className={inputLook(look)}>
                <InputGroupInput
                    autoComplete="off"
                    enterKeyHint="search"
                    id={id}
                    name={Parameter.Word}
                    onChange={({ target }) => setWord(target.value)}
                    placeholder={placeholder ?? label}
                    ref={input}
                    style={letters}
                    type="search"
                    value={word}
                />
                <SearchSign look={look} />
                {word !== '' && (
                    <ClearButton
                        look={look}
                        onClear={() => {
                            setWord('');
                            input.current?.focus({ preventScroll: true });
                        }}
                    />
                )}
            </InputGroup>
        </div>
    );
}

import type { MotionStyle } from './timing';

const FIRST_WAIT = 250;
const STEP = 45;

function digitStyle(place: number): MotionStyle {
    return { '--word-wait': `${FIRST_WAIT + place * STEP}ms` };
}

export function Digits({ children }: { readonly children: string }) {
    return (
        <>
            <span
                aria-hidden="true"
                className="hidden whitespace-nowrap in-entering:inline"
                dir="ltr"
            >
                {Array.from(children, (digit, place) =>
                    digit.trim() === '' ? (
                        digit
                    ) : (
                        <span
                            className="-mt-[0.14em] -mb-[0.22em] inline-block overflow-clip pt-[0.14em] pb-[0.22em] align-top"
                            key={place}
                        >
                            <span
                                className="inline-block in-entering:animate-enter-word"
                                style={digitStyle(place)}
                            >
                                {digit}
                            </span>
                        </span>
                    ),
                )}
            </span>
            <span className="in-entering:sr-only">{children}</span>
        </>
    );
}

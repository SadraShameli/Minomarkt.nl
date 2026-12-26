import type { MotionStyle } from './timing';

function digitStyle(place: number): MotionStyle {
    return { '--digit-order': String(place) };
}

export function Digits({ children }: { readonly children: string }) {
    return (
        <>
            <span aria-hidden="true" className="whitespace-nowrap">
                {[...children].map((digit, place) =>
                    digit.trim() === '' ? (
                        digit
                    ) : (
                        <span
                            className="-mt-[0.14em] -mb-[0.22em] inline-block overflow-clip pt-[0.14em] pb-[0.22em] align-top"
                            key={place}
                        >
                            <span
                                className="in-entering:animate-enter-digit inline-block"
                                style={digitStyle(place)}
                            >
                                {digit}
                            </span>
                        </span>
                    ),
                )}
            </span>
            <span className="sr-only select-none">{children}</span>
        </>
    );
}

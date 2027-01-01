import { useId } from 'react';

const STAR =
    'M20 4L25 14.12L36.17 15.75L28.08 23.63L29.99 34.75L20 29.5L10.01 34.75L11.92 23.63L3.83 15.75L15 14.12Z';

const LINE = { strokeLinejoin: 'round', strokeWidth: 3 } as const;

export function GoogleStars({
    widths,
}: {
    readonly widths: readonly number[];
}) {
    const id = useId();

    return (
        <span className="mb-space-12-14 flex gap-[5px]">
            {widths.map((width, place) => (
                <span
                    className="w-[calc(clamp(30px,3vw,44px)*var(--drawing-scale))]"
                    key={place}
                >
                    <svg aria-hidden viewBox="0 0 40 40">
                        <clipPath id={`${id}-${place}`}>
                            <rect height="40" width={width} />
                        </clipPath>
                        <path
                            className="fill-primary-600 stroke-primary-600"
                            d={STAR}
                            {...LINE}
                        />
                        <g clipPath={`url(#${id}-${place})`}>
                            <path
                                className="fill-primary-400 stroke-primary-400"
                                d={STAR}
                                {...LINE}
                            />
                        </g>
                    </svg>
                </span>
            ))}
        </span>
    );
}

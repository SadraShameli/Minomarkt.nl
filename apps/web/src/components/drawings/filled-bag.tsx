import { Drawing, type DrawingProps } from './drawing';

export function FilledBag({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            hasShadow
            height="350"
            viewBox="38 10 230 350"
            width="230"
        >
            <g>
                <path
                    d="M56 196 94 174h162l-36 22z"
                    fill="var(--color-primary-900)"
                />
                <g transform="rotate(5 178 92)">
                    <svg
                        height="172"
                        viewBox="0 0 160 160"
                        width="172"
                        x="92"
                        y="6"
                    >
                        <g transform="translate(24 0) rotate(9 56 80)">
                            <path
                                d="M20 44C20 22 38 10 56 10s36 12 36 34l-10 92c-1 10-10 18-26 18s-25-8-26-18z"
                                fill="var(--color-primary-200)"
                            />
                            <ellipse
                                cx="56"
                                cy="42"
                                fill="var(--color-primary-300)"
                                rx="35"
                                ry="25"
                            />
                            <ellipse
                                cx="56"
                                cy="41"
                                fill="var(--color-primary-100)"
                                rx="29"
                                ry="19"
                            />
                            <ellipse
                                cx="42"
                                cy="36"
                                fill="var(--color-primary-700)"
                                rx="11"
                                ry="8"
                            />
                            <ellipse
                                cx="60"
                                cy="31"
                                fill="var(--color-primary-800)"
                                rx="12"
                                ry="8"
                            />
                            <ellipse
                                cx="74"
                                cy="40"
                                fill="var(--color-primary-700)"
                                rx="10"
                                ry="8"
                            />
                            <ellipse
                                cx="50"
                                cy="47"
                                fill="var(--color-primary-600)"
                                rx="12"
                                ry="8"
                            />
                            <ellipse
                                cx="66"
                                cy="50"
                                fill="var(--color-primary-800)"
                                rx="11"
                                ry="7"
                            />
                            <path
                                d="M40 45q8 5 16-1t18 2"
                                fill="none"
                                stroke="var(--color-white)"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="4.5"
                            />
                            <path
                                d="M22 76 90 62 82 136c-1 10-10 18-26 18s-25-8-26-18z"
                                fill="var(--color-primary-500)"
                            />
                            <path
                                d="M90 62l-8 74c-1 10-10 18-26 18 12-6 16-14 17-24l5-65z"
                                fill="var(--color-primary-600)"
                            />
                            <path
                                d="M31 98l53-11M34 118l48-10"
                                fill="none"
                                stroke="var(--color-primary-300)"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="5"
                            />
                        </g>
                    </svg>
                </g>
                <g transform="rotate(-12 115 147)">
                    <svg
                        height="142"
                        viewBox="0 0 160 160"
                        width="142"
                        x="44"
                        y="76"
                    >
                        <path
                            d="M149.2 67.4q1.8 12.6-.1 25-1.9 12.4-7.7 22.6-5.9 10.2-16.1 19.3-10.3 9.2-21.6 12.4-11.4 3.2-24 3.6-12.5.5-24.5-3.8-11.9-4.2-21.3-12.7-9.5-8.4-15.8-18.5-6.3-10.2-8.2-22.7-2-12.6-.1-24.6 1.9-12 8.1-23.3 6.2-11.2 16.3-18.3 10.2-7.1 21.6-12.2 11.4-5 24.1-5.8 12.8-.8 24.6 3.5 11.9 4.3 21.1 12.7 9.2 8.3 15.5 19.3 6.3 10.9 8.1 23.5z"
                            fill="var(--color-primary-500)"
                        />
                        <path
                            d="M137.5 69.8q2 10.2.5 20.6-1.4 10.4-6.8 19.5-5.3 9.1-14 15.1-8.6 6-17.6 9.8-9 3.9-19.6 2.8-10.5-1-20-4.2-9.4-3.2-17.4-9.2-7.9-6.1-12.1-15.2-4.1-9.2-6.4-19.1-2.2-9.9-1.4-19.8 .9-9.8 6-18.5 5.2-8.6 13.4-15 8.2-6.4 18.1-11.3 9.9-4.9 19.9-3.6 9.9 1.3 20.2 3.6 10.2 2.3 17.2 9 7.1 6.6 12.6 15.9 5.5 9.4 7.4 19.6z"
                            fill="var(--color-primary-200)"
                        />
                        <path
                            d="M67.1 48.2q.6 1.8-.1 3.7-.7 1.9-1.5 3.7-.8 1.9-2.4 2.8-1.7.8-3.4 1.3-1.8.5-3.7 1.2-1.9.6-3.6-.2-1.7-.9-3.1-2.1-1.4-1.1-2.6-3-1.1-1.9-1.1-3.7 .1-1.9-.2-3.7-.3-1.8.9-3.6 1.2-1.7 2.7-3.1 1.5-1.3 3.4-1.9 1.8-.7 3.6-.4 1.8.4 3.7 1 1.9.6 3.1 1.7 1.2 1 2.5 2.8 1.2 1.8 1.8 3.5z"
                            fill="var(--color-primary-700)"
                        />
                        <circle
                            cx="53"
                            cy="47"
                            fill="var(--color-primary-500)"
                            r="2.4"
                        />
                        <path
                            d="M107.3 42.2q.5 1.8.2 3.4-.3 1.6-1.1 3.3-.8 1.7-2 2.5-1.3.7-3 1.4-1.7.6-3.3 1.2-1.7.5-3.5-.5-1.7-1-3.1-1.9-1.5-.9-1.9-2.6-.3-1.6-.8-3.3-.5-1.7-.5-3.5 0-1.8 1-3.4 1.1-1.5 2.4-2.4 1.3-.9 2.9-1.8 1.6-.9 3.4-.7 1.7.2 3.2.8 1.5.6 3.1 1.8 1.6 1.2 2.1 2.5 .5 1.4.9 3.2z"
                            fill="var(--color-primary-700)"
                        />
                        <circle
                            cx="95"
                            cy="41"
                            fill="var(--color-primary-500)"
                            r="2.4"
                        />
                        <path
                            d="M128.5 76.1q.8 1.9.1 3.7-.8 1.9-1.3 3.5-.6 1.6-2.1 3-1.4 1.4-3.4 2-1.9.7-3.8.6-1.9 0-3.8-.6-1.9-.5-3.3-2.1-1.3-1.6-2.1-3.1-.8-1.5-1.5-3.3-.8-1.8-.2-3.7 .7-2 1.8-3.7 1.1-1.8 2.5-3.1 1.4-1.2 3-1.9 1.7-.8 3.6-.5 2 .3 3.6 1.1 1.6.8 3.4 1.8 1.8 1 2.2 2.6 .5 1.7 1.3 3.7z"
                            fill="var(--color-primary-700)"
                        />
                        <circle
                            cx="115"
                            cy="75"
                            fill="var(--color-primary-500)"
                            r="2.4"
                        />
                        <path
                            d="M55.9 88.2q.6 1.8.1 3.6-.5 1.8-1.6 3.2-1 1.4-2.2 2.8-1.1 1.4-2.9 1.4-1.7.1-3.3.6-1.7.5-3.5-.5-1.7-1.1-3.2-2-1.4-.8-2.4-2.3-.9-1.4-.6-3.2 .3-1.8.3-3.4 0-1.7.9-3.1 .9-1.3 2.1-2.7 1.2-1.3 3-1.7 1.8-.4 3.4-.8 1.7-.3 3.3.7 1.5 1 2.9 2.1 1.3 1.1 2.1 2.3 .9 1.2 1.6 3z"
                            fill="var(--color-primary-700)"
                        />
                        <circle
                            cx="43"
                            cy="87"
                            fill="var(--color-primary-500)"
                            r="2.4"
                        />
                        <path
                            d="M90.7 80.2q0 1.8-.1 3.8 0 2-1.2 3.5-1.1 1.6-2.6 2.8-1.4 1.3-3.1 2.2-1.7 1-3.7 1-2-.1-3.6-1.2-1.6-1.1-3.4-2.1-1.9-1.1-2.4-2.7-.5-1.7-1.3-3.6-.9-1.9-.2-3.7 .8-1.8 1.4-3.4 .6-1.6 2.4-2.7 1.8-1.1 3.5-1.7 1.8-.6 3.6-.9 1.8-.4 3.6.4 1.8.7 3.3 2 1.6 1.2 2.7 2.8 1.1 1.7 1.1 3.5z"
                            fill="var(--color-primary-700)"
                        />
                        <circle
                            cx="77"
                            cy="79"
                            fill="var(--color-primary-500)"
                            r="2.4"
                        />
                        <path
                            d="M115.3 112.2q.3 1.8-.2 3.6-.5 1.8-1.7 3.6-1.2 1.9-2.4 2.7-1.3.8-3.2 2.1-2 1.2-3.8 1-1.8-.2-3.6-.8-1.8-.7-3.5-2-1.7-1.3-2.4-3-.7-1.7-1.2-3.6-.5-1.8 0-3.7 .5-1.8 1.4-3.4 .8-1.6 2.4-2.9 1.6-1.4 3.4-2.1 1.7-.7 3.6-.8 1.9-.2 3.6.7 1.6 1 3.4 2.2 1.8 1.3 2.8 2.9 1.1 1.7 1.4 3.5z"
                            fill="var(--color-primary-700)"
                        />
                        <circle
                            cx="101"
                            cy="111"
                            fill="var(--color-primary-500)"
                            r="2.4"
                        />
                        <path
                            d="M78.1 118.4q.2 1.6-.1 3.4-.3 1.8-1.5 3.3-1.3 1.4-2.4 2.3-1.1 1-2.7 1.6-1.6.6-3.4.6-1.9.1-3.4-.3-1.6-.3-3.1-1.8-1.5-1.5-2.3-2.9-.9-1.4-.9-3-.1-1.6 0-3.2 .2-1.7 1.3-3.3 1.1-1.6 2.3-2.7 1.2-1.1 2.8-1.8 1.6-.7 3.3-.9 1.8-.2 3.4.6 1.7.9 3 2.1 1.4 1.3 2.4 2.8 1 1.6 1.3 3.2z"
                            fill="var(--color-primary-700)"
                        />
                        <circle
                            cx="65"
                            cy="117"
                            fill="var(--color-primary-500)"
                            r="2.4"
                        />
                        <ellipse
                            cx="76"
                            cy="60"
                            fill="var(--color-primary-950)"
                            rx="5.5"
                            ry="2.8"
                            transform="rotate(20 76 60)"
                        />
                        <ellipse
                            cx="62"
                            cy="72"
                            fill="var(--color-primary-950)"
                            rx="5.5"
                            ry="2.8"
                            transform="rotate(-40 62 72)"
                        />
                        <ellipse
                            cx="98"
                            cy="64"
                            fill="var(--color-primary-950)"
                            rx="5.5"
                            ry="2.8"
                            transform="rotate(60 98 64)"
                        />
                        <ellipse
                            cx="98"
                            cy="94"
                            fill="var(--color-primary-950)"
                            rx="5.5"
                            ry="2.8"
                            transform="rotate(-20 98 94)"
                        />
                        <ellipse
                            cx="82"
                            cy="104"
                            fill="var(--color-primary-950)"
                            rx="5.5"
                            ry="2.8"
                            transform="rotate(35 82 104)"
                        />
                        <ellipse
                            cx="58"
                            cy="106"
                            fill="var(--color-primary-950)"
                            rx="5.5"
                            ry="2.8"
                            transform="rotate(70 58 106)"
                        />
                        <ellipse
                            cx="118"
                            cy="98"
                            fill="var(--color-primary-950)"
                            rx="5.5"
                            ry="2.8"
                            transform="rotate(10 118 98)"
                        />
                    </svg>
                </g>
                <g transform="rotate(8 200 154)">
                    <svg
                        height="128"
                        viewBox="0 0 176 160"
                        width="128"
                        x="136"
                        y="90"
                    >
                        <path
                            d="M18 118h140v14c0 16-12 24-26 24H44c-14 0-26-8-26-24z"
                            fill="var(--color-primary-500)"
                        />
                        <path
                            d="M158 118v14c0 16-12 24-26 24h-20c16-6 22-18 24-38z"
                            fill="var(--color-primary-600)"
                        />
                        <rect
                            fill="var(--color-primary-950)"
                            height="28"
                            rx="14"
                            width="156"
                            x="10"
                            y="96"
                        />
                        <path
                            d="M12 88h152l-22 6-20 22-22-20-88 2z"
                            fill="var(--color-primary-300)"
                        />
                        <path
                            d="M8 72h160v18H8z"
                            fill="var(--color-primary-200)"
                        />
                        <path
                            d="M16 74C16 34 46 8 88 8s72 26 72 66c0 6-144 6-144 0z"
                            fill="var(--color-primary-500)"
                        />
                        <path
                            d="M160 74c0-40-30-66-72-66 30 10 48 32 48 70 14-1 24-2 24-4z"
                            fill="var(--color-primary-600)"
                        />
                        <ellipse
                            cx="58"
                            cy="34"
                            fill="var(--color-primary-100)"
                            rx="6"
                            ry="3.6"
                            transform="rotate(-30 58 34)"
                        />
                        <ellipse
                            cx="84"
                            cy="24"
                            fill="var(--color-primary-100)"
                            rx="6"
                            ry="3.6"
                            transform="rotate(5 84 24)"
                        />
                        <ellipse
                            cx="110"
                            cy="34"
                            fill="var(--color-primary-100)"
                            rx="6"
                            ry="3.6"
                            transform="rotate(28 110 34)"
                        />
                        <ellipse
                            cx="44"
                            cy="54"
                            fill="var(--color-primary-100)"
                            rx="6"
                            ry="3.6"
                            transform="rotate(-40 44 54)"
                        />
                        <ellipse
                            cx="74"
                            cy="48"
                            fill="var(--color-primary-100)"
                            rx="6"
                            ry="3.6"
                            transform="rotate(-8 74 48)"
                        />
                        <ellipse
                            cx="102"
                            cy="54"
                            fill="var(--color-primary-100)"
                            rx="6"
                            ry="3.6"
                            transform="rotate(18 102 54)"
                        />
                        <ellipse
                            cx="128"
                            cy="56"
                            fill="var(--color-primary-100)"
                            rx="6"
                            ry="3.6"
                            transform="rotate(40 128 56)"
                        />
                    </svg>
                </g>
            </g>
            <path
                d="M220 196 256 174v158a9 9 0 0 1-5 8l-31 20z"
                fill="var(--color-primary-600)"
            />
            <path
                d="M220 196 238 185v163l-18 12z"
                fill="var(--color-primary-700)"
                opacity=".45"
            />
            <path
                d="M56 196h164v164H66a10 10 0 0 1-10-10z"
                fill="var(--color-primary-500)"
            />
            <path d="M56 196h164v14H56z" fill="var(--color-primary-400)" />
            <path
                d="M98 203c0 74 80 74 80 0"
                data-part="handle"
                fill="none"
                stroke="var(--color-primary-100)"
                strokeLinecap="round"
                strokeWidth="10"
            />
            <circle cx="98" cy="203" fill="var(--color-primary-800)" r="8" />
            <circle cx="178" cy="203" fill="var(--color-primary-800)" r="8" />
        </Drawing>
    );
}

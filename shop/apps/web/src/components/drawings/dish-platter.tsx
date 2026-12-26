import { Drawing, type DrawingProps } from './drawing';

export function DishPlatter({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            height="160"
            viewBox="0 0 160 160"
            width="160"
        >
            <ellipse
                cx="80"
                cy="98"
                fill="var(--color-primary-100)"
                rx="76"
                ry="48"
            />
            <ellipse
                cx="80"
                cy="91"
                fill="var(--color-white)"
                rx="76"
                ry="48"
            />
            <ellipse
                cx="80"
                cy="91"
                fill="var(--color-primary-200)"
                rx="62"
                ry="37"
            />
            <rect
                fill="var(--color-primary-800)"
                height="12"
                rx="6"
                transform="rotate(-20 44.0 78.0)"
                width="26"
                x="31"
                y="72"
            />
            <rect
                fill="var(--color-primary-700)"
                height="12"
                rx="6"
                transform="rotate(10 58.0 66.0)"
                width="26"
                x="45"
                y="60"
            />
            <rect
                fill="var(--color-primary-700)"
                height="12"
                rx="6"
                transform="rotate(30 50.0 96.0)"
                width="26"
                x="37"
                y="90"
            />
            <rect
                fill="var(--color-primary-800)"
                height="12"
                rx="6"
                transform="rotate(-40 70.0 84.0)"
                width="26"
                x="57"
                y="78"
            />
            <rect
                fill="var(--color-primary-700)"
                height="12"
                rx="6"
                transform="rotate(5 66.0 104.0)"
                width="26"
                x="53"
                y="98"
            />
            <rect
                fill="var(--color-primary-700)"
                height="12"
                rx="6"
                transform="rotate(60 38.0 92.0)"
                width="26"
                x="25"
                y="86"
            />
            <rect
                fill="var(--color-primary-700)"
                height="12"
                rx="6"
                transform="rotate(40 78.0 68.0)"
                width="26"
                x="65"
                y="62"
            />
            <rect
                fill="var(--color-primary-300)"
                height="8"
                rx="2"
                transform="rotate(60 98.0 62.0)"
                width="30"
                x="83"
                y="58"
            />
            <rect
                fill="var(--color-primary-50)"
                height="8"
                rx="2"
                transform="rotate(40 108.0 70.0)"
                width="30"
                x="93"
                y="66"
            />
            <rect
                fill="var(--color-primary-300)"
                height="8"
                rx="2"
                transform="rotate(70 118.0 80.0)"
                width="30"
                x="103"
                y="76"
            />
            <rect
                fill="var(--color-primary-50)"
                height="8"
                rx="2"
                transform="rotate(20 100.0 78.0)"
                width="30"
                x="85"
                y="74"
            />
            <rect
                fill="var(--color-primary-300)"
                height="8"
                rx="2"
                transform="rotate(50 112.0 92.0)"
                width="30"
                x="97"
                y="88"
            />
            <rect
                fill="var(--color-primary-300)"
                height="8"
                rx="2"
                transform="rotate(80 96.0 92.0)"
                width="30"
                x="81"
                y="88"
            />
            <circle cx="90" cy="112" fill="var(--color-primary-300)" r="13" />
            <circle cx="90" cy="112" fill="var(--color-white)" r="9" />
        </Drawing>
    );
}

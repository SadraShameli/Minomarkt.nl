import { Drawing, type DrawingProps } from './drawing';

export function Salad({ className }: DrawingProps) {
    return (
        <Drawing
            className={className}
            height="160"
            viewBox="0 0 160 160"
            width="160"
        >
            <path
                d="M10 72h140c0 44-28 78-70 78s-70-34-70-78z"
                fill="var(--color-primary-200)"
            />
            <path
                d="M118 72h32c0 44-28 78-70 78 24-14 38-42 38-78z"
                fill="var(--color-primary-300)"
            />
            <path
                d="M52.7 55.2Q51.1 60.0 52.1 64.5Q53.1 69.0 48.6 73.0Q44.0 77.0 39.0 79.6Q34.0 82.3 29.8 78.2Q25.6 74.1 20.0 71.9Q14.4 69.7 13.1 64.9Q11.9 60.0 14.5 54.6Q17.1 49.1 21.1 44.4Q25.1 39.6 29.5 41.7Q34.0 43.8 38.1 43.1Q42.1 42.4 48.2 46.4Q54.4 50.5 52.7 55.2z"
                fill="var(--color-primary-400)"
            />
            <path
                d="M84.2 40.9Q87.6 46.0 82.8 50.7Q78.0 55.3 76.2 61.0Q74.3 66.7 68.2 66.6Q62.0 66.5 56.3 66.1Q50.6 65.8 46.5 60.7Q42.4 55.6 41.5 50.8Q40.6 46.0 41.0 39.5Q41.4 33.0 45.3 29.8Q49.2 26.6 55.6 26.2Q62.0 25.9 66.6 28.0Q71.1 30.2 76.0 33.0Q80.8 35.7 84.2 40.9z"
                fill="var(--color-primary-300)"
            />
            <path
                d="M114.4 38.3Q113.9 44.0 113.0 49.7Q112.2 55.4 108.8 57.7Q105.5 60.0 99.8 64.4Q94.0 68.7 89.0 65.0Q84.0 61.2 77.7 58.0Q71.5 54.9 70.4 49.4Q69.3 44.0 71.6 39.2Q74.0 34.4 78.2 28.4Q82.5 22.4 88.2 21.2Q94.0 20.1 99.8 24.0Q105.7 28.0 110.3 30.3Q114.8 32.6 114.4 38.3z"
                fill="var(--color-primary-400)"
            />
            <path
                d="M142.4 52.3Q141.9 58.0 141.2 62.3Q140.6 66.6 136.4 70.6Q132.3 74.6 128.1 77.5Q124.0 80.4 118.5 76.9Q112.9 73.4 109.7 70.3Q106.4 67.1 106.5 62.6Q106.6 58.0 107.6 52.1Q108.7 46.3 110.7 42.4Q112.7 38.6 118.3 39.5Q124.0 40.5 128.6 40.1Q133.2 39.8 138.1 43.2Q142.9 46.6 142.4 52.3z"
                fill="var(--color-primary-300)"
            />
            <path
                d="M98.2 57.7Q99.0 62.0 98.2 67.9Q97.4 73.8 93.2 78.0Q89.0 82.2 83.5 82.0Q78.0 81.7 72.1 81.0Q66.2 80.4 62.1 75.4Q57.9 70.5 58.1 66.2Q58.2 62.0 59.3 56.9Q60.4 51.7 65.2 49.2Q69.9 46.6 74.0 42.7Q78.0 38.7 83.5 42.9Q89.1 47.0 93.2 50.2Q97.4 53.4 98.2 57.7z"
                fill="var(--color-primary-400)"
            />
            <circle cx="50" cy="60" fill="var(--color-primary-700)" r="11" />
            <circle cx="50" cy="60" fill="var(--color-primary-500)" r="7" />
            <circle cx="106" cy="58" fill="var(--color-primary-700)" r="11" />
            <circle cx="106" cy="58" fill="var(--color-primary-500)" r="7" />
            <circle cx="78" cy="40" fill="var(--color-primary-700)" r="11" />
            <circle cx="78" cy="40" fill="var(--color-primary-500)" r="7" />
            <rect
                fill="var(--color-white)"
                height="12"
                rx="2"
                transform="rotate(12 66.0 58.0)"
                width="12"
                x="60"
                y="52"
            />
            <rect
                fill="var(--color-white)"
                height="12"
                rx="2"
                transform="rotate(-14 92.0 62.0)"
                width="12"
                x="86"
                y="56"
            />
            <rect
                fill="var(--color-white)"
                height="12"
                rx="2"
                transform="rotate(20 34.0 52.0)"
                width="12"
                x="28"
                y="46"
            />
            <rect
                fill="var(--color-white)"
                height="12"
                rx="2"
                transform="rotate(8 122.0 46.0)"
                width="12"
                x="116"
                y="40"
            />
            <rect
                fill="var(--color-primary-100)"
                height="13"
                rx="6.5"
                width="152"
                x="4"
                y="66"
            />
        </Drawing>
    );
}

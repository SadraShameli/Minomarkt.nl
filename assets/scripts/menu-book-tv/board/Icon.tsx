import alert from '~/icons/line/alert.svg?raw';
import check from '~/icons/line/check.svg?raw';
import chevron from '~/icons/line/chevron.svg?raw';
import close from '~/icons/line/close.svg?raw';
import download from '~/icons/line/download.svg?raw';
import minus from '~/icons/line/minus.svg?raw';
import moon from '~/icons/line/moon.svg?raw';
import next from '~/icons/line/next.svg?raw';
import plus from '~/icons/line/plus.svg?raw';
import previous from '~/icons/line/previous.svg?raw';
import sun from '~/icons/line/sun.svg?raw';

const ICONS = {
    alert,
    check,
    chevron,
    close,
    download,
    minus,
    moon,
    next,
    plus,
    previous,
    sun,
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({
    className = '',
    name,
}: {
    className?: string;
    name: IconName;
}) {
    return (
        <span
            aria-hidden="true"
            className={`mino-board-icon ${className}`.trim()}
            dangerouslySetInnerHTML={{ __html: ICONS[name] }}
        />
    );
}

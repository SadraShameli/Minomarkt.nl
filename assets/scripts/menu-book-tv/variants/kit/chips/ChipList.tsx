import clsx from 'clsx';

export function ChipList({
    inline = false,
    labels,
    title,
}: {
    inline?: boolean;
    labels: readonly string[];
    title: string;
}) {
    if (labels.length === 0) {
        return null;
    }

    return (
        <div
            className={clsx('mino-tv-chips', inline && 'mino-tv-chips--inline')}
        >
            <span className="mino-tv-chips__label">{title}</span>
            <span className="mino-tv-chips__list">
                {labels.map((label) => (
                    <span className="mino-tv-chips__chip" key={label}>
                        {label}
                    </span>
                ))}
            </span>
        </div>
    );
}

import { Icon, type IconName } from './Icon';

export function RoundButton({
    className = '',
    icon,
    isDisabled = false,
    label,
    onClick,
}: {
    className?: string;
    icon: IconName;
    isDisabled?: boolean;
    label: string;
    onClick?: () => void;
}) {
    return (
        <button
            aria-label={label}
            className={`mino-round-button ${className}`.trim()}
            disabled={isDisabled}
            onClick={onClick}
            type="button"
        >
            <Icon name={icon} />
        </button>
    );
}

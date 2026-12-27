import {
    ArrowLeft,
    ArrowRight,
    ArrowUpRight,
    Calendar,
    Check,
    ChevronDown,
    CircleStar,
    Clock,
    createLucideIcon,
    Download,
    ExclamationMark,
    Heart,
    House,
    List,
    type LucideIcon,
    MapPin,
    Minus,
    Moon,
    Plus,
    ReceiptText,
    Search,
    Settings2,
    ShoppingCart,
    Star,
    Sun,
    Trash2,
    User,
    X,
} from 'lucide-react';

export const IconName = {
    Alert: 'alert',
    Arrow: 'arrow',
    Back: 'back',
    Calendar: 'calendar',
    Cart: 'cart',
    Check: 'check',
    Chevron: 'chevron',
    Clock: 'clock',
    Close: 'close',
    Coin: 'coin',
    Download: 'download',
    Filters: 'filters',
    Heart: 'heart',
    House: 'house',
    Info: 'info',
    List: 'list',
    Minus: 'minus',
    Moon: 'moon',
    Next: 'next',
    Outward: 'outward',
    Pin: 'pin',
    Plus: 'plus',
    Previous: 'previous',
    Receipt: 'receipt',
    Search: 'search',
    Star: 'star',
    Sun: 'sun',
    Trash: 'trash',
    User: 'user',
} as const;

export type IconName = (typeof IconName)[keyof typeof IconName];

const BareInfo = createLucideIcon('bare-info', [
    ['path', { d: 'M12 11v6.5M12 6.5v.1', key: 'info' }],
]);

const ICONS: Readonly<Record<IconName, LucideIcon>> = {
    [IconName.Alert]: ExclamationMark,
    [IconName.Arrow]: ArrowRight,
    [IconName.Back]: ArrowLeft,
    [IconName.Calendar]: Calendar,
    [IconName.Cart]: ShoppingCart,
    [IconName.Check]: Check,
    [IconName.Chevron]: ChevronDown,
    [IconName.Clock]: Clock,
    [IconName.Close]: X,
    [IconName.Coin]: CircleStar,
    [IconName.Download]: Download,
    [IconName.Filters]: Settings2,
    [IconName.Heart]: Heart,
    [IconName.House]: House,
    [IconName.Info]: BareInfo,
    [IconName.List]: List,
    [IconName.Minus]: Minus,
    [IconName.Moon]: Moon,
    [IconName.Next]: ArrowRight,
    [IconName.Outward]: ArrowUpRight,
    [IconName.Pin]: MapPin,
    [IconName.Plus]: Plus,
    [IconName.Previous]: ArrowLeft,
    [IconName.Receipt]: ReceiptText,
    [IconName.Search]: Search,
    [IconName.Star]: Star,
    [IconName.Sun]: Sun,
    [IconName.Trash]: Trash2,
    [IconName.User]: User,
};

const LINE = 2.2;
const STRONG_LINE = 2.8;
const STRONG_ICONS: ReadonlySet<IconName> = new Set([
    IconName.Arrow,
    IconName.Outward,
]);

interface IconProps {
    readonly className?: string;
    readonly name: IconName;
}

export function Icon({ className, name }: IconProps) {
    const Glyph = ICONS[name];

    return (
        <Glyph
            aria-hidden
            className={className}
            strokeWidth={STRONG_ICONS.has(name) ? STRONG_LINE : LINE}
        />
    );
}

import {
    siFacebook,
    siGoogle,
    siInstagram,
    type SimpleIcon,
    siPinterest,
    siReddit,
    siSnapchat,
    siTelegram,
    siTiktok,
    siTripadvisor,
    siVimeo,
    siWhatsapp,
    siX,
    siYoutube,
} from 'simple-icons';

const BrandName = {
    Facebook: 'facebook',
    Google: 'google',
    Instagram: 'instagram',
    LinkedIn: 'linkedin',
    Pinterest: 'pinterest',
    Reddit: 'reddit',
    Snapchat: 'snapchat',
    Telegram: 'telegram',
    TikTok: 'tiktok',
    Tripadvisor: 'tripadvisor',
    Twitter: 'twitter',
    Vimeo: 'vimeo',
    WhatsApp: 'whatsapp',
    X: 'x',
    YouTube: 'youtube',
} as const;

type BrandName = (typeof BrandName)[keyof typeof BrandName];

interface BrandShape {
    readonly path: string;
    readonly viewBox: string;
}

function packaged({ path }: SimpleIcon): BrandShape {
    return { path, viewBox: '0 0 24 24' };
}

const BRANDS: Readonly<Record<BrandName, BrandShape>> = {
    [BrandName.Facebook]: packaged(siFacebook),
    [BrandName.Google]: packaged(siGoogle),
    [BrandName.Instagram]: packaged(siInstagram),
    [BrandName.LinkedIn]: {
        path: 'M20 20h-4v-7c0-1.92-.85-2.99-2.37-2.99-1.65 0-2.63 1.12-2.63 3V20H7V7h4v1.46s1.25-2.2 4.08-2.2S20 7.99 20 11.56zM2.44 4.92A2.45 2.45 0 0 1 0 2.46C0 1.1 1.1 0 2.44 0c1.35 0 2.44 1.1 2.44 2.46S3.79 4.92 2.44 4.92M0 20h5V7H0z',
        viewBox: '0 0 20 20',
    },
    [BrandName.Pinterest]: packaged(siPinterest),
    [BrandName.Reddit]: packaged(siReddit),
    [BrandName.Snapchat]: packaged(siSnapchat),
    [BrandName.Telegram]: packaged(siTelegram),
    [BrandName.TikTok]: packaged(siTiktok),
    [BrandName.Tripadvisor]: packaged(siTripadvisor),
    [BrandName.Twitter]: {
        path: 'M6.29 16A11.5 11.5 0 0 0 17.97 4.5l-.02-.52q1.21-.86 2.05-2.09-1.13.5-2.36.64a4 4 0 0 0 1.8-2.24q-1.21.7-2.6.98a4.15 4.15 0 0 0-5.8-.17 4 4 0 0 0-1.2 3.86A11.8 11.8 0 0 1 1.39.74a4 4 0 0 0 1.27 5.39q-.99-.04-1.86-.5v.05a4.06 4.06 0 0 0 3.3 3.96q-.93.24-1.86.06a4.1 4.1 0 0 0 3.83 2.81A8.3 8.3 0 0 1 0 14.2 12 12 0 0 0 6.29 16',
        viewBox: '0 -2 20 20',
    },
    [BrandName.Vimeo]: packaged(siVimeo),
    [BrandName.WhatsApp]: packaged(siWhatsapp),
    [BrandName.X]: packaged(siX),
    [BrandName.YouTube]: packaged(siYoutube),
};

const BRAND_SIZE = 24;

interface BrandIconProps {
    readonly className?: string;
    readonly name: BrandName;
}

export function BrandIcon({ className, name }: BrandIconProps) {
    const { path, viewBox } = BRANDS[name];

    return (
        <svg
            aria-hidden
            className={className}
            fill="currentColor"
            height={BRAND_SIZE}
            viewBox={viewBox}
            width={BRAND_SIZE}
        >
            <path d={path} />
        </svg>
    );
}

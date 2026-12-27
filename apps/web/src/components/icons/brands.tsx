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

export const BrandName = {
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

export type BrandName = (typeof BrandName)[keyof typeof BrandName];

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

export function GoogleColors({ className }: { readonly className?: string }) {
    return (
        <svg
            aria-hidden
            className={className}
            height={BRAND_SIZE}
            viewBox="0 0 118 120"
            width={BRAND_SIZE}
        >
            <path
                d="M117.6,61.3636364 C117.6,57.1090909 117.218182,53.0181818 116.509091,49.0909091 L60,49.0909091 L60,72.3 L92.2909091,72.3 C90.9,79.8 86.6727273,86.1545455 80.3181818,90.4090909 L80.3181818,105.463636 L99.7090909,105.463636 C111.054545,95.0181818 117.6,79.6363636 117.6,61.3636364 L117.6,61.3636364 Z"
                fill="#4285F4"
            />
            <path
                d="M60,120 C76.2,120 89.7818182,114.627273 99.7090909,105.463636 L80.3181818,90.4090909 C74.9454545,94.0090909 68.0727273,96.1363636 60,96.1363636 C44.3727273,96.1363636 31.1454545,85.5818182 26.4272727,71.4 L6.38181818,71.4 L6.38181818,86.9454545 C16.2545455,106.554545 36.5454545,120 60,120 L60,120 Z"
                fill="#34A853"
            />
            <path
                d="M26.4272727,71.4 C25.2272727,67.8 24.5454545,63.9545455 24.5454545,60 C24.5454545,56.0454545 25.2272727,52.2 26.4272727,48.6 L26.4272727,33.0545455 L6.38181818,33.0545455 C2.31818182,41.1545455 0,50.3181818 0,60 C0,69.6818182 2.31818182,78.8454545 6.38181818,86.9454545 L26.4272727,71.4 L26.4272727,71.4 Z"
                fill="#FBBC05"
            />
            <path
                d="M60,23.8636364 C68.8090909,23.8636364 76.7181818,26.8909091 82.9363636,32.8363636 L100.145455,15.6272727 C89.7545455,5.94545455 76.1727273,0 60,0 C36.5454545,0 16.2545455,13.4454545 6.38181818,33.0545455 L26.4272727,48.6 C31.1454545,34.4181818 44.3727273,23.8636364 60,23.8636364 L60,23.8636364 Z"
                fill="#EA4335"
            />
        </svg>
    );
}

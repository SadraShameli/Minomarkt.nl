import {
    BrandIcon,
    BrandName,
    GoogleColors,
    Icon,
    IconName,
} from '~/components/icons';

const ROW = 'flex flex-wrap gap-space-24';
const PART = 'flex flex-col items-center gap-space-9 text-15';

export function IconsExample() {
    return (
        <>
            <ul className={ROW}>
                {Object.values(IconName).map((name) => (
                    <li className={PART} key={name}>
                        <Icon name={name} />
                        {name}
                    </li>
                ))}
            </ul>
            <ul className={ROW}>
                {Object.values(BrandName).map((name) => (
                    <li className={PART} key={name}>
                        <BrandIcon name={name} />
                        {name}
                    </li>
                ))}
                <li className={PART}>
                    <GoogleColors />
                    google-colors
                </li>
            </ul>
        </>
    );
}

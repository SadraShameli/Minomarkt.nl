import { AccountWaiting } from '~/app/[locale]/(site)/account/account-waiting';
import { AccountSection } from '~/features/account/frame/sections';

export default function Loading() {
    return <AccountWaiting section={AccountSection.Preferences} />;
}

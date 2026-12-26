import { sendToSection } from '~/features/account/frame/old-addresses';
import { AccountSection } from '~/features/account/frame/sections';

export function GET(): Response {
    return sendToSection(AccountSection.Addresses);
}

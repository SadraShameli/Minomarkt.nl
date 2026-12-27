export type { AskedKind, Choice, Consent } from './choice';

export { isAllowed, isMapAllowed, runsUntilRefused } from './choice';
export {
    allowMap,
    beforeStatisticsStop,
    onConsentChange,
    saveChoice,
    startConsent,
    useConsent,
    whenAllowed,
} from './consent';
export { CookieTable } from './cookie-table';
export { ConsentOpener } from './notice/opener';
export { ConsentRoot } from './notice/root';
export { CONSENT_OPENER_MARK } from './notice/opener-mark';
export { ConsentSwitches } from './switches';

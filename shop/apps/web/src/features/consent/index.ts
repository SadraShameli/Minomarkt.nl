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

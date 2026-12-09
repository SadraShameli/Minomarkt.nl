export const PaperLayout = { A4: 'a4', Thermal: 'thermal' } as const;
export type PaperLayout = (typeof PaperLayout)[keyof typeof PaperLayout];

export const JobState = {
    Held: 'held',
    Queued: 'queued',
    Claimed: 'claimed',
    Submitting: 'submitting',
    Submitted: 'submitted',
    Failed: 'failed',
    Uncertain: 'uncertain',
    Cancelled: 'cancelled',
} as const;
export type JobState = (typeof JobState)[keyof typeof JobState];

export const PrinterScheme = {
    Ipp: 'ipp:',
    SecureIpp: 'ipps:',
    EscPos: 'tcp:',
} as const;
export type PrinterScheme = (typeof PrinterScheme)[keyof typeof PrinterScheme];

export const PrintConsoleRoute = {
    Board: 'board',
    Request: 'request',
    Activate: 'activate',
    Cancel: 'cancel',
    Pair: 'stations',
    Revoke: 'revoke',
    Settings: 'settings',
} as const;
export type PrintConsoleRoute =
    (typeof PrintConsoleRoute)[keyof typeof PrintConsoleRoute];

export const PrintConnectorRoute = {
    Claim: 'claim',
    Heartbeat: 'heartbeat',
    Begin: 'begin',
    Result: 'result',
} as const;
export type PrintConnectorRoute =
    (typeof PrintConnectorRoute)[keyof typeof PrintConnectorRoute];

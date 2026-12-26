export const access = {};

export const secondStep = {
    login: {
        mfa: {
            description: 'Vul de code van 6 cijfers uit je authenticator-app in.',
            recoveryDescription: 'Vul een van je herstelcodes in.',
            useAuthenticatorPrompt: 'Heb je je authenticator-app bij de hand?',
            useRecoveryCodePrompt: 'Kun je niet meer bij je authenticator-app?',
        },
    },
    profile: {
        mfa: {
            disableChallengeDescription:
                'Vul de code van 6 cijfers uit je authenticator-app in om tweestapsverificatie uit te schakelen.',
            disableDescription:
                'Je staat op het punt tweestapsverificatie voor je account uit te schakelen.',
            recoveryCodesDescription:
                'Kopieer en bewaar deze herstelcodes. Je hebt ze nodig als je niet meer bij je authenticator-app kunt.',
            setupDescription:
                'Scan de QR-code met je authenticator-app en vul daarna de code van 6 cijfers in.',
        },
    },
};

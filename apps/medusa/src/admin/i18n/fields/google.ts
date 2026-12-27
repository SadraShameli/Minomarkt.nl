export const google = {
    blocks: {
        client: 'Toegang tot Google',
        customers: 'Inloggen met Google voor klanten',
        figures: 'Rapportcijfers',
        merchant: 'Merchant Center',
        profile: 'Bedrijfsprofiel',
        statistics: 'Statistieken',
    },
    fields: {
        accountId: {
            fault: 'Vul alleen cijfers in. De menukaart kan niet zonder.',
            label: 'Google-accountnummer',
        },
        analyticsPropertyId: {
            fault: 'Vul alleen cijfers in.',
            label: 'GA4-propertynummer',
        },
        clientId: { label: 'OAuth-client-ID' },
        clientSecret: {
            hint: 'Een nieuw geheim stopt de verbinding. Laat leeg om het te houden.',
            label: 'OAuth-clientgeheim',
        },
        customerClientId: { label: 'Client-ID voor klanten' },
        customerClientSecret: { label: 'Clientgeheim voor klanten' },
        locationId: {
            fault: 'Vul alleen cijfers in. De menukaart kan niet zonder.',
            label: 'Google-locatienummer',
        },
        measurementId: {
            fault: 'Het nummer begint met G-.',
            label: 'Meetnummer van Analytics',
        },
        measurementSecret: { label: 'Geheim voor metingen' },
        menuEnabled: {
            hint: 'Kan alleen aan met toestemming voor het bedrijfsprofiel en beide nummers.',
            label: 'Menukaart naar Google sturen',
        },
        merchantAccountId: {
            fault: 'Vul alleen cijfers in.',
            label: 'Accountnummer bij Merchant Center',
        },
        merchantDataSource: {
            fault: 'Vul alleen cijfers in.',
            label: 'Gegevensbron bij Merchant Center',
        },
        searchConsoleSite: {
            fault: 'Begin met sc-domain: of https://.',
            label: 'Search Console-property',
        },
        tagManagerId: {
            fault: 'Het nummer begint met GTM-.',
            label: 'Nummer van Tag Manager',
        },
    },
    notices: {
        permission:
            'De menukaart kan niet aan: er is geen toestemming voor het bedrijfsprofiel. Verbind Google eerst.',
        restart:
            'Een andere client-ID of een ander geheim telt pas als de winkel in Dokploy opnieuw is gestart.',
    },
};

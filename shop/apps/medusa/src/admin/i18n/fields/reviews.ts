export const reviews = {
    blocks: { requests: 'Verzoeken om een beoordeling' },
    fields: {
        delayHours: {
            fault: 'Vul een getal in van 1 tot en met 167.',
            hint: 'In uren.',
            label: 'Wachttijd na afhalen',
        },
        googleUrl: {
            fault: 'Begin de link met https://.',
            label: 'Google-reviewlink',
        },
        pauseDays: {
            fault: 'Vul 0 of meer in.',
            hint: 'Bij 0 is er geen pauze.',
            label: 'Dagen tussen twee verzoeken',
        },
    },
    notices: {},
};

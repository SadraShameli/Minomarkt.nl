export const welcome = {
    blocks: { offer: 'Welkomstaanbieding' },
    fields: {
        enabled: { label: 'Welkomstaanbieding actief' },
        promotionId: {
            fault: 'Kies een code die bestaat, aan staat en als welkomstaanbieding is gemarkeerd.',
            hint: 'Je ziet alleen codes die bij Kortingscodes als welkomstaanbieding zijn gemarkeerd.',
            label: 'Kortingscode',
        },
    },
    notices: { gone: 'De gekozen code bestaat niet meer of staat uit.' },
};

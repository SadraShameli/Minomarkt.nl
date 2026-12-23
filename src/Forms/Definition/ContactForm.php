<?php

declare(strict_types=1);

namespace App\Forms\Definition;

use App\Forms\FormConfirmation;
use App\Forms\FormConsent;
use App\Forms\FormControl;
use App\Forms\FormField;
use App\Pages\Drawing;

final readonly class ContactForm implements FormDefinition
{
    public function fields(): array
    {
        return [
            new FormField(1, FormControl::Text, __('Naam', 'minomarkt'), autocomplete: 'name'),
            new FormField(2, FormControl::Email, __('E-mail', 'minomarkt')),
            new FormField(3, FormControl::Phone, __('Telefoon', 'minomarkt'), isRequired: false, isWide: true),
            new FormField(4, FormControl::Textarea, __('Bericht', 'minomarkt'), isWide: true),
            new FormField(5, FormControl::Consent, __('Privacy', 'minomarkt'), isWide: true, consentHtml: FormConsent::html()),
        ];
    }

    public function button(): string
    {
        return __('Versturen', 'minomarkt');
    }

    public function confirmation(): FormConfirmation
    {
        return new FormConfirmation(
            text: __('We nemen zo snel mogelijk contact met je op.', 'minomarkt'),
            title: __('Bedankt!', 'minomarkt'),
            drawing: Drawing::Envelope,
        );
    }

    public function receiptSubject(): string
    {
        return __('We hebben je bericht ontvangen', 'minomarkt');
    }
}

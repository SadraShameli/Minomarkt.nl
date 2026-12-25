<?php

declare(strict_types=1);

namespace App\Forms\Definition;

use App\Forms\FormConfirmation;
use App\Forms\FormControl;
use App\Forms\FormField;
use App\Forms\FormPrivacyNote;
use App\Pages\Drawing;

final readonly class CateringForm implements FormDefinition
{
    private const int LEAD_DAYS = 1;

    public function fields(): array
    {
        return [
            new FormField(1, FormControl::Text, __('Naam', 'minomarkt'), autocomplete: 'name'),
            new FormField(2, FormControl::Phone, __('Telefoon', 'minomarkt')),
            new FormField(4, FormControl::Date, __('Datum', 'minomarkt'), isPaired: true, leadDays: self::LEAD_DAYS),
            new FormField(6, FormControl::Number, __('Aantal personen', 'minomarkt'), isPaired: true, minimum: 1),
            new FormField(8, FormControl::Textarea, __('Wensen', 'minomarkt'), isRequired: false, isWide: true, isLow: true, placeholder: __('Bijv. tijd, gerechten, allergieën', 'minomarkt')),
        ];
    }

    public function formerFields(): array
    {
        return [
            new FormField(3, FormControl::Email, __('E-mailadres', 'minomarkt')),
            new FormField(5, FormControl::Text, __('Tijd ophalen', 'minomarkt')),
            new FormField(7, FormControl::Text, __('Gelegenheid', 'minomarkt')),
            new FormField(9, FormControl::Text, __('Privacy', 'minomarkt')),
        ];
    }

    public function button(): string
    {
        return __('Aanvraag versturen', 'minomarkt');
    }

    public function noteHtml(): string
    {
        return FormPrivacyNote::html();
    }

    public function confirmation(): FormConfirmation
    {
        return new FormConfirmation(
            text: __('We bellen je zo snel mogelijk.', 'minomarkt'),
            title: __('Bedankt!', 'minomarkt'),
            drawing: Drawing::Dinner,
        );
    }

    public function receiptSubject(): null
    {
        return null;
    }
}

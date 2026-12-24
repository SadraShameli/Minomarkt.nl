<?php

declare(strict_types=1);

namespace App\Forms\Definition;

use App\Forms\FormConfirmation;
use App\Forms\FormConsent;
use App\Forms\FormControl;
use App\Forms\FormField;
use App\Pages\Drawing;

final readonly class CateringForm implements FormDefinition
{
    private const int OPEN_MINUTES = 12 * 60;

    private const int CLOSE_MINUTES = 21 * 60;

    private const int STEP_MINUTES = 15;

    public function fields(): array
    {
        return [
            new FormField(1, FormControl::Text, __('Naam', 'minomarkt'), isWide: true, autocomplete: 'name'),
            new FormField(2, FormControl::Phone, __('Telefoon', 'minomarkt')),
            new FormField(3, FormControl::Email, __('E-mail', 'minomarkt')),
            new FormField(4, FormControl::Date, __('Datum', 'minomarkt')),
            new FormField(5, FormControl::Time, __('Tijd ophalen', 'minomarkt'), placeholder: __('Kies een tijd', 'minomarkt'), choices: self::times()),
            new FormField(6, FormControl::Number, __('Aantal personen', 'minomarkt'), minimum: 1),
            new FormField(7, FormControl::Select, __('Gelegenheid', 'minomarkt'), isRequired: false, placeholder: __('Kies een gelegenheid', 'minomarkt'), choices: self::occasions()),
            new FormField(8, FormControl::Textarea, __('Wensen en opmerkingen', 'minomarkt'), isRequired: false, isWide: true),
            new FormField(9, FormControl::Consent, __('Privacy', 'minomarkt'), isWide: true, consentHtml: FormConsent::html()),
        ];
    }

    public function button(): string
    {
        return __('Aanvraag versturen', 'minomarkt');
    }

    public function confirmation(): FormConfirmation
    {
        return new FormConfirmation(
            text: __('We nemen zo snel mogelijk contact met je op.', 'minomarkt'),
            title: __('Bedankt!', 'minomarkt'),
            drawing: Drawing::Dinner,
        );
    }

    public function receiptSubject(): string
    {
        return __('We hebben je cateringaanvraag ontvangen', 'minomarkt');
    }

    /**
     * @return array<string, string>
     */
    private static function times(): array
    {
        $times = array_map(
            static fn (int $minutes): string => sprintf('%02d:%02d', intdiv($minutes, 60), $minutes % 60),
            range(self::OPEN_MINUTES, self::CLOSE_MINUTES, self::STEP_MINUTES),
        );

        return array_combine($times, $times);
    }

    /**
     * @return array<string, string>
     */
    private static function occasions(): array
    {
        $occasions = [
            __('Verjaardag', 'minomarkt'),
            __('Bruiloft of feest', 'minomarkt'),
            __('Zakelijk', 'minomarkt'),
            __('Anders', 'minomarkt'),
        ];

        return array_combine($occasions, $occasions);
    }
}

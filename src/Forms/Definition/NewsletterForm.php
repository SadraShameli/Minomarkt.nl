<?php

declare(strict_types=1);

namespace App\Forms\Definition;

use App\Forms\FormConfirmation;
use App\Forms\FormControl;
use App\Forms\FormField;

final readonly class NewsletterForm implements FormDefinition
{
    public const int EMAIL_FIELD = 1;

    public function fields(): array
    {
        return [
            new FormField(self::EMAIL_FIELD, FormControl::Email, __('E-mailadres', 'minomarkt'), isWide: true, placeholder: __('Je e-mailadres', 'minomarkt')),
        ];
    }

    public function button(): string
    {
        return __('Aanmelden', 'minomarkt');
    }

    public function confirmation(): FormConfirmation
    {
        return new FormConfirmation(__('Bedankt! Je bent aangemeld voor de nieuwsbrief.', 'minomarkt'));
    }

    public function receiptSubject(): null
    {
        return null;
    }
}

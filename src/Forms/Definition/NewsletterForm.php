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

    public function formerFields(): array
    {
        return [];
    }

    public function button(): string
    {
        return __('Aanmelden', 'minomarkt');
    }

    public function noteHtml(): string
    {
        return '';
    }

    public function confirmation(): FormConfirmation
    {
        return new FormConfirmation(__('Bijna klaar! Klik op de link in de e-mail die we je sturen. Sta je al op de lijst? Dan krijg je geen e-mail en hoef je niets te doen.', 'minomarkt'));
    }

    public function receiptSubject(): null
    {
        return null;
    }
}

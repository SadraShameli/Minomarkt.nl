<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use App\ThirdParty\Newsletter\Brevo\BrevoFieldDefinition;

enum NewsletterProviderType: string
{
    public const FIELD_NAME = 'newsletter_provider';

    case Brevo = 'brevo';

    public function label(): string
    {
        return match ($this) {
            self::Brevo => 'Brevo',
        };
    }

    public function definition(): NewsletterProviderDefinition
    {
        return match ($this) {
            self::Brevo => new BrevoFieldDefinition(self::Brevo),
        };
    }

    /**
     * @return array<string, string>
     */
    public static function choices(): array
    {
        $choices = [];
        foreach (self::cases() as $case) {
            $choices[$case->value] = $case->label();
        }

        return $choices;
    }
}

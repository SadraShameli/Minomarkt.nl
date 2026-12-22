<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

enum MailColor: string
{
    case White = '#ffffff';
    case Primary50 = '#fbf6f1';
    case Primary100 = '#f5ebdf';
    case Primary200 = '#ead3be';
    case Primary300 = '#dcb495';
    case Primary700 = '#964d38';
    case Primary800 = '#793f33';
    case Primary900 = '#63352b';
    case Primary950 = '#351a15';

    /**
     * @return array<string, string>
     */
    public static function context(): array
    {
        $context = [];
        foreach (self::cases() as $color) {
            $context['color_' . strtolower($color->name)] = $color->value;
        }

        return $context;
    }
}

<?php

declare(strict_types=1);

namespace App\ThirdParty\Mollie;

use App\Core\Bootable;
use App\ThirdParty\Notifications\Emails\MailColor;

final class CardFieldStyle implements Bootable
{
    private const string OPTION_PREFIX = 'pre_option_mollie_components_';

    private const string FONT_SIZE = '18px';

    public function boot(): void
    {
        foreach (['color', 'invalid_color'] as $option) {
            add_filter(self::OPTION_PREFIX . $option, static fn (): string => MailColor::Primary950->value);
        }
        add_filter(self::OPTION_PREFIX . '::placeholder', static fn (): array => ['color' => MailColor::Primary950->value]);
        add_filter(self::OPTION_PREFIX . 'fontSize', static fn (): string => self::FONT_SIZE);
    }
}

<?php

declare(strict_types=1);

namespace App\ThirdParty\Nextend;

use App\Helpers\HtmlText;

enum NoticeMessage: string
{
    case Linked = 'Your %1$s account is successfully linked with your account. Now you can sign in with %2$s easily.';
    case Unlinked = 'Unlink successful.';

    public function translated(): string
    {
        return match ($this) {
            self::Linked => __('Google-account gekoppeld.', 'minomarkt'),
            self::Unlinked => __('Google-account ontkoppeld.', 'minomarkt'),
        };
    }

    public function original(string $providerLabel): string
    {
        return sprintf(__($this->value, 'nextend-facebook-connect'), $providerLabel, $providerLabel);
    }

    public static function normalize(string $message): string
    {
        $label = Provider::Google->instance()?->getLabel() ?? '';
        foreach (self::cases() as $notice) {
            if ($message === $notice->original($label)) {
                return $notice->translated();
            }
        }

        return HtmlText::plain($message);
    }
}

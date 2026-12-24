<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Addresses\SitePage;
use App\Core\Config\OptionsRepository;
use App\Core\Config\SavedOptions;

final readonly class ContactChannels
{
    private const string WHATSAPP_ICON = 'whatsapp';

    private const string PHONE_PATTERN = '/^(\d{3})(\d{3})(\d{4})$/';

    private function __construct(
        public string $phone,
        public string $phoneUrl,
        public string $whatsappUrl,
    ) {
    }

    public static function current(): self
    {
        $options = OptionsRepository::instance();
        $phone = $options->restaurant()->phone();

        return new self(
            preg_replace(self::PHONE_PATTERN, '$1 $2 $3', $phone) ?? $phone,
            'tel:' . $phone,
            self::whatsappUrl($options->raw()),
        );
    }

    public static function contactUrl(): string
    {
        $channels = self::current();

        return SitePage::Contact->url() ?: ($channels->phone !== '' ? $channels->phoneUrl : home_url('/'));
    }

    private static function whatsappUrl(SavedOptions $options): string
    {
        $rows = $options['socials']['socials'] ?? [];
        foreach (is_array($rows) ? $rows : [] as $row) {
            $url = $row['social']['url'] ?? null;
            if (($row['icon'] ?? null) === self::WHATSAPP_ICON && is_string($url)) {
                return $url;
            }
        }

        return '';
    }
}

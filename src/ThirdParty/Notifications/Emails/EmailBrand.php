<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

final class EmailBrand
{
    private const LOGO_ATTACHMENT_ID = 738;

    private const LAYOUT_MARKER = 'data-mino-email-layout';

    public static function isBranded(string $html): bool
    {
        return str_contains($html, self::LAYOUT_MARKER);
    }

    /**
     * @return array<string, string>
     */
    public static function context(): array
    {
        $contact = get_field('contact', 'option');
        $contact = is_array($contact) ? $contact : [];
        $address = get_field('address', 'option');
        $address = is_array($address) ? $address : [];

        return [
            'brand_name' => wp_specialchars_decode((string) get_bloginfo('name'), ENT_QUOTES),
            'brand_url' => home_url('/'),
            'brand_logo_url' => (string) wp_get_attachment_url(self::LOGO_ATTACHMENT_ID),
            'brand_phone' => (string) ($contact['phone'] ?? ''),
            'brand_email' => (string) ($contact['email'] ?? ''),
            'brand_kvk' => (string) ($contact['kvk'] ?? ''),
            'brand_address' => (string) ($address['address'] ?? ''),
            'brand_city' => (string) ($address['city'] ?? ''),
            'layout_marker' => self::LAYOUT_MARKER,
        ];
    }
}

<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

use App\Helpers\ContactChannels;

final class EmailBrand
{
    private const LOGO = '/assets/images/mail/logo.png';

    private const FONT = '/assets/fonts/gabarito/gabarito-latin.woff2';

    private const FONT_STACK = 'Gabarito,Arial,Helvetica,sans-serif';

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

        return MailColor::context() + [
            'brand_name' => wp_specialchars_decode((string) get_bloginfo('name'), ENT_QUOTES),
            'brand_url' => home_url('/'),
            'brand_logo_url' => self::asset(self::LOGO),
            'brand_phone' => ContactChannels::current()->phone,
            'brand_email' => (string) ($contact['email'] ?? ''),
            'brand_kvk' => (string) ($contact['kvk'] ?? ''),
            'brand_address' => (string) ($address['address'] ?? ''),
            'brand_city' => (string) ($address['city'] ?? ''),
            'font_stack' => self::FONT_STACK,
            'font_url' => self::asset(self::FONT),
            'layout_marker' => self::LAYOUT_MARKER,
        ];
    }

    private static function asset(string $path): string
    {
        return set_url_scheme(get_theme_file_uri($path), (string) wp_parse_url(home_url(), PHP_URL_SCHEME));
    }
}

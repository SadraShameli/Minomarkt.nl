<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;

final class ContactDetails
{
    /**
     * @return list<ContactDetail>
     */
    public static function build(bool $showsAddress = true, bool $showsPhone = true, bool $showsEmail = true): array
    {
        return array_values(array_filter([
            $showsAddress ? self::address() : null,
            $showsPhone ? self::phone() : null,
            $showsEmail ? self::email() : null,
        ]));
    }

    /**
     * @return list<ContactDetail>
     */
    public static function company(): array
    {
        return array_values(array_filter([
            self::registration(__('KvK', 'minomarkt'), 'kvk'),
            self::registration(__('BTW', 'minomarkt'), 'vat'),
        ]));
    }

    private static function address(): ?ContactDetail
    {
        $address = OptionsRepository::instance()->raw()['address'] ?? [];
        $lines = is_array($address) ? array_values(array_filter([
            trim((string) ($address['address'] ?? '')),
            trim(($address['postcode'] ?? '') . ' ' . ($address['city'] ?? '')),
        ])) : [];

        return $lines === [] ? null : new ContactDetail(__('Adres', 'minomarkt'), $lines);
    }

    private static function phone(): ?ContactDetail
    {
        $channels = ContactChannels::current();

        return $channels->phone === '' ? null : new ContactDetail(__('Telefoon', 'minomarkt'), [$channels->phone], $channels->phoneUrl);
    }

    private static function email(): ?ContactDetail
    {
        $email = self::option('email');

        return $email === '' ? null : new ContactDetail(__('E-mail', 'minomarkt'), [$email], 'mailto:' . $email);
    }

    private static function registration(string $label, string $key): ?ContactDetail
    {
        $value = self::option($key);

        return $value === '' ? null : new ContactDetail($label, [$value]);
    }

    private static function option(string $key): string
    {
        $contact = OptionsRepository::instance()->raw()['contact'] ?? [];

        return is_array($contact) ? trim((string) ($contact[$key] ?? '')) : '';
    }
}

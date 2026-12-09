<?php

declare(strict_types=1);

namespace App\Core\Config\Section;

use App\ServiceArea\Coordinates;

final readonly class RestaurantOptions
{
    public const string DELIVERY_SERVICE = 'Thuisbezorgd';

    private const string COUNTRY_CALLING_CODE = '+31';

    private const string TRUNK_PREFIX = '0';

    /**
     * @param array<string, mixed> $data
     */
    public function __construct(private array $data)
    {
    }

    public function phone(): string
    {
        return (string) ($this->contact()['phone'] ?? '');
    }

    public function internationalPhone(): string
    {
        $digits = preg_replace('/\D+/', '', $this->phone()) ?? '';
        if ($digits === '') {
            return '';
        }

        return str_starts_with($digits, self::TRUNK_PREFIX)
            ? self::COUNTRY_CALLING_CODE . substr($digits, strlen(self::TRUNK_PREFIX))
            : '+' . $digits;
    }

    public function kvk(): string
    {
        return preg_replace('/\D+/', '', (string) ($this->contact()['kvk'] ?? '')) ?? '';
    }

    public function email(): string
    {
        return (string) ($this->contact()['email'] ?? '');
    }

    public function streetAddress(): string
    {
        return (string) ($this->address()['address'] ?? '');
    }

    public function postcode(): string
    {
        return (string) ($this->address()['postcode'] ?? '');
    }

    public function city(): string
    {
        return (string) ($this->address()['city'] ?? '');
    }

    public function locality(): string
    {
        return trim((string) ($this->address()['locality'] ?? ''));
    }

    public function latitude(): ?float
    {
        $value = $this->address()['latitude'] ?? '';

        return is_numeric($value) ? (float) $value : null;
    }

    public function longitude(): ?float
    {
        $value = $this->address()['longitude'] ?? '';

        return is_numeric($value) ? (float) $value : null;
    }

    public function coordinates(): ?Coordinates
    {
        return Coordinates::tryFrom($this->latitude(), $this->longitude());
    }

    public function hasAddress(): bool
    {
        return $this->streetAddress() !== '' && $this->city() !== '';
    }

    public function logoId(): int
    {
        $value = $this->data['site_logo'] ?? 0;

        return is_numeric($value) ? (int) $value : 0;
    }

    public function photoId(): int
    {
        $value = $this->restaurant()['photo'] ?? 0;

        return is_numeric($value) ? (int) $value : 0;
    }

    public function knowledgeBasePageId(): int
    {
        $value = $this->data['knowledge_base_page'] ?? 0;

        return is_numeric($value) ? (int) $value : 0;
    }

    public function menuPageId(): int
    {
        $value = $this->data['menu_page'] ?? 0;

        return is_numeric($value) ? (int) $value : 0;
    }

    public function storePageId(): int
    {
        $value = $this->data['store_page'] ?? 0;

        return is_numeric($value) ? (int) $value : 0;
    }

    public function cateringPageId(): int
    {
        $value = $this->data['catering_page'] ?? 0;

        return is_numeric($value) ? (int) $value : 0;
    }

    /**
     * @return array<int, string>
     */
    public function socialUrls(): array
    {
        $rows = $this->socials()['socials'] ?? [];
        if (!is_array($rows)) {
            return [];
        }

        $urls = [];
        foreach ($rows as $row) {
            if (!is_array($row)) {
                continue;
            }

            $link = $row['social'] ?? [];
            $url = is_array($link) ? (string) ($link['url'] ?? '') : '';
            if ($url !== '') {
                $urls[$url] = $url;
            }
        }

        return array_values($urls);
    }

    /**
     * @return array<int, string>
     */
    public function alternateNames(): array
    {
        $rows = $this->restaurant()['alternate_names'] ?? [];
        if (!is_array($rows)) {
            return [];
        }

        $names = [];
        foreach ($rows as $row) {
            $name = is_array($row) ? trim((string) ($row['name'] ?? '')) : '';
            if ($name !== '') {
                $names[$name] = $name;
            }
        }

        return array_values($names);
    }

    /**
     * @return array<int, string>
     */
    public function servesCuisine(): array
    {
        $rows = $this->restaurant()['serves_cuisine'] ?? [];
        if (!is_array($rows)) {
            return [];
        }

        $cuisines = [];
        foreach ($rows as $row) {
            $cuisine = is_array($row) ? trim((string) ($row['cuisine'] ?? '')) : '';
            if ($cuisine !== '') {
                $cuisines[$cuisine] = $cuisine;
            }
        }

        return array_values($cuisines);
    }

    public function priceRange(): string
    {
        return trim((string) ($this->restaurant()['price_range'] ?? ''));
    }

    /**
     * @return array<int, string>
     */
    public function paymentMethods(): array
    {
        $methods = $this->restaurant()['payment_accepted'] ?? [];
        if (!is_array($methods)) {
            return [];
        }

        return array_values(array_filter(
            array_map(static fn (mixed $method): string => trim((string) $method), $methods),
            static fn (string $method): bool => $method !== '',
        ));
    }

    public function areaServed(): string
    {
        return trim((string) ($this->restaurant()['area_served'] ?? ''));
    }

    public function deliveryUrl(): ?string
    {
        $url = trim((string) ($this->restaurant()['delivery_url'] ?? ''));
        $scheme = parse_url($url, PHP_URL_SCHEME);

        return is_string($scheme) && strtolower($scheme) === 'https' && filter_var($url, FILTER_VALIDATE_URL) !== false ? $url : null;
    }

    public function acceptsReservations(): bool
    {
        return (bool) ($this->restaurant()['accepts_reservations'] ?? false);
    }

    /**
     * @return array<string, mixed>
     */
    private function contact(): array
    {
        $section = $this->data['contact'] ?? [];

        return is_array($section) ? $section : [];
    }

    /**
     * @return array<string, mixed>
     */
    private function address(): array
    {
        $section = $this->data['address'] ?? [];

        return is_array($section) ? $section : [];
    }

    /**
     * @return array<string, mixed>
     */
    private function socials(): array
    {
        $section = $this->data['socials'] ?? [];

        return is_array($section) ? $section : [];
    }

    /**
     * @return array<string, mixed>
     */
    private function restaurant(): array
    {
        $section = $this->data['restaurant'] ?? [];

        return is_array($section) ? $section : [];
    }
}

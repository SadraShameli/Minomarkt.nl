<?php

declare(strict_types=1);

namespace App\Core\Config;

use App\Core\Config\Section\AlgoliaOptions;
use App\Core\Config\Section\ApiOptions;
use App\Core\Config\Section\FooterOptions;
use App\Core\Config\Section\FormEntryOptions;
use App\Core\Config\Section\GoogleBusinessProfileOptions;
use App\Core\Config\Section\GoogleOptions;
use App\Core\Config\Section\GoogleReportOptions;
use App\Core\Config\Section\LoyaltyOptions;
use App\Core\Config\Section\NewsletterOptions;
use App\Core\Config\Section\PickupOptions;
use App\Core\Config\Section\RestaurantOptions;
use App\Core\Config\Section\ReviewOptions;
use App\Core\Config\Section\SentryField;
use App\Core\Config\Section\SentryOptions;
use App\Core\Config\Section\ShoppingOptions;
use App\Core\Config\Section\WelcomeOfferOptions;

final class OptionsRepository
{
    private const OPTIONS_POST = 'option';

    private static ?self $instance = null;

    /** @var array<string, mixed>|null */
    private ?array $cache = null;
    private ?PickupOptions $pickup = null;
    private ?ShoppingOptions $shopping = null;
    private ?SentryOptions $sentry = null;

    public static function instance(): self
    {
        return self::$instance ??= new self();
    }

    public function api(): ApiOptions
    {
        $section = $this->raw()['api'] ?? [];

        return new ApiOptions(is_array($section) ? $section : []);
    }

    public function pickup(): PickupOptions
    {
        return $this->pickup ??= new PickupOptions($this->group('pickup'));
    }

    public function shopping(): ShoppingOptions
    {
        return $this->shopping ??= new ShoppingOptions($this->group('shopping'));
    }

    public function sentry(): SentryOptions
    {
        if ($this->sentry === null) {
            $values = [];
            foreach (SentryField::cases() as $field) {
                $values[$field->value] = $this->savedField($field->value);
            }
            $this->sentry = new SentryOptions($values);
        }

        return $this->sentry;
    }

    public function algolia(): AlgoliaOptions
    {
        return new AlgoliaOptions($this->raw());
    }

    public function googleBusinessProfile(): GoogleBusinessProfileOptions
    {
        $data = $this->raw();

        return new GoogleBusinessProfileOptions(
            enabled: (bool) ($data[GoogleBusinessProfileOptions::ENABLED] ?? false),
            accountId: is_string($data[GoogleBusinessProfileOptions::ACCOUNT_ID] ?? null) ? trim($data[GoogleBusinessProfileOptions::ACCOUNT_ID]) : '',
            locationId: is_string($data[GoogleBusinessProfileOptions::LOCATION_ID] ?? null) ? trim($data[GoogleBusinessProfileOptions::LOCATION_ID]) : '',
        );
    }

    public function google(): GoogleOptions
    {
        $data = $this->raw();

        return new GoogleOptions(
            clientId: is_string($data[GoogleOptions::CLIENT_ID] ?? null) ? trim($data[GoogleOptions::CLIENT_ID]) : '',
            clientSecret: is_string($data[GoogleOptions::CLIENT_SECRET] ?? null) ? trim($data[GoogleOptions::CLIENT_SECRET]) : '',
        );
    }

    public function googleReports(): GoogleReportOptions
    {
        $data = $this->raw();

        return new GoogleReportOptions(
            propertyId: is_string($data[GoogleReportOptions::PROPERTY_ID] ?? null) ? trim($data[GoogleReportOptions::PROPERTY_ID]) : '',
            searchConsoleSite: is_string($data[GoogleReportOptions::SEARCH_CONSOLE_SITE] ?? null) ? trim($data[GoogleReportOptions::SEARCH_CONSOLE_SITE]) : '',
        );
    }

    public function newsletter(): NewsletterOptions
    {
        return new NewsletterOptions($this->raw());
    }

    public function loyalty(): LoyaltyOptions
    {
        return new LoyaltyOptions($this->raw());
    }

    public function restaurant(): RestaurantOptions
    {
        return new RestaurantOptions($this->raw());
    }

    public function reviews(): ReviewOptions
    {
        return new ReviewOptions($this->raw());
    }

    public function welcomeOffer(): WelcomeOfferOptions
    {
        return new WelcomeOfferOptions($this->raw());
    }

    public function footer(): FooterOptions
    {
        $section = $this->raw()['footer'] ?? [];

        return new FooterOptions(is_array($section) ? $section : []);
    }

    public function formEntries(): FormEntryOptions
    {
        $section = $this->raw()['notifications'] ?? [];

        return new FormEntryOptions(is_array($section) ? $section : []);
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function openingTimesRaw(): array
    {
        $raw = $this->raw()['opening_times'] ?? [];

        return is_array($raw) ? array_values(array_filter($raw, 'is_array')) : [];
    }

    /** @return array<string, mixed> */
    private function group(string $name): array
    {
        $section = $this->savedField($name);

        return is_array($section) ? $section : [];
    }

    private function savedField(string $name): mixed
    {
        if ($this->cache !== null) {
            return $this->cache[$name] ?? null;
        }

        acf_init();
        $postId = acf_get_valid_post_id(self::OPTIONS_POST);
        $key = acf_get_reference($name, $postId);
        if (!is_string($key) || acf_get_metadata($postId, $name) === null) {
            return null;
        }
        $field = acf_get_field($key);

        return is_array($field) && $field['name'] === $name ? get_field($key, self::OPTIONS_POST) : null;
    }

    /**
     * @return array<string, mixed>
     */
    public function raw(): array
    {
        if ($this->cache === null) {
            $raw = get_fields(self::OPTIONS_POST);
            $this->cache = is_array($raw) ? $raw : [];
        }

        return $this->cache;
    }
}

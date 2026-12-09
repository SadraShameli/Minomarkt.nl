<?php

declare(strict_types=1);

namespace App\Customer;

final class Preferences
{
    public const FIELD_ALLERGENS = 'mino_preferences_allergens';

    public const FIELD_PICKUP_WINDOW = 'mino_preferences_preferred_pickup_window';

    public const FIELD_NEWSLETTER = 'mino_preferences_newsletter_optin';

    public const META_NEWSLETTER_CONSENT_AT = 'mino_newsletter_consent_at';

    public const PICKUP_WINDOW_ANY = 'any';

    /**
     * @param array<int, int> $allergens
     */
    public function __construct(
        public readonly array $allergens = [],
        public readonly string $pickupWindow = self::PICKUP_WINDOW_ANY,
        public readonly bool $newsletter = false,
    ) {
    }

    public static function defaults(): self
    {
        return new self();
    }

    public function withNewsletter(bool $newsletter): self
    {
        return new self(
            allergens: $this->allergens,
            pickupWindow: $this->pickupWindow,
            newsletter: $newsletter,
        );
    }

    public static function loadFor(int $userId): self
    {
        if ($userId <= 0) {
            return self::defaults();
        }

        $userRef = 'user_' . $userId;

        $rawAllergens = get_field(self::FIELD_ALLERGENS, $userRef);
        $allergens = [];
        if (is_array($rawAllergens)) {
            foreach ($rawAllergens as $entry) {
                if (is_array($entry) && isset($entry['term_id'])) {
                    $entry = $entry['term_id'];
                } elseif ($entry instanceof \WP_Term) {
                    $entry = $entry->term_id;
                }
                $id = (int) $entry;
                if ($id > 0) {
                    $allergens[] = $id;
                }
            }
        }

        $window = (string) get_field(self::FIELD_PICKUP_WINDOW, $userRef);
        if ($window === '') {
            $window = self::PICKUP_WINDOW_ANY;
        }

        return new self(
            allergens: array_values(array_unique($allergens)),
            pickupWindow: $window,
            newsletter: (bool) get_field(self::FIELD_NEWSLETTER, $userRef),
        );
    }

    public function persistTo(int $userId): void
    {
        if ($userId <= 0) {
            return;
        }

        $userRef = 'user_' . $userId;
        update_field(self::FIELD_ALLERGENS, $this->allergens, $userRef);
        update_field(self::FIELD_PICKUP_WINDOW, $this->pickupWindow, $userRef);
        update_field(self::FIELD_NEWSLETTER, $this->newsletter, $userRef);
    }

    public static function forget(int $userId): bool
    {
        if ($userId <= 0) {
            return false;
        }

        $userRef = 'user_' . $userId;
        $removed = false;
        foreach ([self::FIELD_ALLERGENS, self::FIELD_PICKUP_WINDOW, self::FIELD_NEWSLETTER] as $field) {
            $removed = acf_delete_metadata($userRef, $field) || $removed;
            $removed = acf_delete_metadata($userRef, $field, true) || $removed;
            acf_flush_value_cache($userRef, $field);
        }

        return delete_user_meta($userId, self::META_NEWSLETTER_CONSENT_AT) || $removed;
    }

    /**
     * @return array{dietary: array<int, string>, pickupWindow: string, newsletter: bool}
     */
    public function toLegacyArray(): array
    {
        $dietary = [];
        foreach ($this->allergens as $termId) {
            $term = get_term($termId, 'allergen');
            if ($term instanceof \WP_Term) {
                $dietary[] = $term->slug;
            }
        }

        return [
            'dietary' => $dietary,
            'pickupWindow' => $this->pickupWindow,
            'newsletter' => $this->newsletter,
        ];
    }
}

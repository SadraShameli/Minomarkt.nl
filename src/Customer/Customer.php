<?php

declare(strict_types=1);

namespace App\Customer;

final class Customer
{
    private const ADDRESS_BOOK_ACF_FIELD = 'mino_addresses';

    public function __construct(private readonly int $userId)
    {
    }

    public static function for(int $userId): ?self
    {
        return $userId > 0 ? new self($userId) : null;
    }

    public static function current(): ?self
    {
        return self::for(get_current_user_id());
    }

    public function userId(): int
    {
        return $this->userId;
    }

    public function user(): ?\WP_User
    {
        $user = get_user_by('id', $this->userId);

        return $user instanceof \WP_User ? $user : null;
    }

    public function firstName(): string
    {
        $user = $this->user();

        return $user instanceof \WP_User ? (string) $user->first_name : '';
    }

    public function lastName(): string
    {
        $user = $this->user();

        return $user instanceof \WP_User ? (string) $user->last_name : '';
    }

    public function displayName(): string
    {
        $user = $this->user();

        return $user instanceof \WP_User ? (string) $user->display_name : '';
    }

    public function email(): string
    {
        $user = $this->user();

        return $user instanceof \WP_User ? (string) $user->user_email : '';
    }

    public function memberSince(): ?\DateTimeImmutable
    {
        $user = $this->user();
        if (!$user instanceof \WP_User || $user->user_registered === '') {
            return null;
        }

        $parsed = \DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $user->user_registered, wp_timezone());

        return $parsed === false ? null : $parsed;
    }

    public function billingAddress(): BillingAddress
    {
        return BillingAddress::fromUserMeta($this->userId);
    }

    public function hasBillingAddress(): bool
    {
        return !$this->billingAddress()->isEmpty();
    }

    public function setBillingAddress(BillingAddress $address): void
    {
        $address->persistTo($this->userId);
    }

    /**
     * @return array<int, Address>
     */
    public function addressBook(): array
    {
        $stored = get_field(self::ADDRESS_BOOK_ACF_FIELD, 'user_' . $this->userId);
        if (!is_array($stored)) {
            return [];
        }

        $out = [];
        foreach ($stored as $row) {
            if (!is_array($row)) {
                continue;
            }
            $out[] = Address::fromAcfRow($row);
        }

        return $out;
    }

    public function defaultAddress(): ?Address
    {
        $book = $this->addressBook();
        if ($book === []) {
            return null;
        }

        foreach ($book as $address) {
            if ($address->isDefault) {
                return $address;
            }
        }

        return $book[0];
    }

    public function findAddress(string $id): ?Address
    {
        foreach ($this->addressBook() as $address) {
            if ($address->id === $id) {
                return $address;
            }
        }

        return null;
    }

    public function upsertAddress(Address $address): void
    {
        $book = $this->addressBook();
        $found = false;

        foreach ($book as $index => $existing) {
            if ($existing->id === $address->id) {
                $book[$index] = $address;
                $found = true;
                break;
            }
        }

        if (!$found) {
            $book[] = $address;
        }

        if ($address->isDefault) {
            foreach ($book as $index => $existing) {
                $book[$index] = $existing->withDefault($existing->id === $address->id);
            }
        }

        $this->persistAddressBook($book);
    }

    public function deleteAddress(string $id): void
    {
        $book = array_values(array_filter(
            $this->addressBook(),
            static fn (Address $a): bool => $a->id !== $id,
        ));
        $this->persistAddressBook($book);
    }

    public function setDefaultAddress(string $id): void
    {
        $book = $this->addressBook();
        foreach ($book as $index => $address) {
            $book[$index] = $address->withDefault($address->id === $id);
        }
        $this->persistAddressBook($book);
    }

    public function forgetAddressBook(): bool
    {
        return delete_field(self::ADDRESS_BOOK_ACF_FIELD, 'user_' . $this->userId);
    }

    public function preferences(): Preferences
    {
        return Preferences::loadFor($this->userId);
    }

    public function setPreferences(Preferences $preferences): void
    {
        $preferences->persistTo($this->userId);
    }

    public function wishlist(): Wishlist
    {
        return Wishlist::loadFor($this->userId);
    }

    public function setWishlist(Wishlist $wishlist): void
    {
        $wishlist->persistTo($this->userId);
    }

    /**
     * @param array<int, Address> $book
     */
    private function persistAddressBook(array $book): void
    {
        $rows = array_map(static fn (Address $a): array => $a->toAcfRow(), $book);
        update_field(self::ADDRESS_BOOK_ACF_FIELD, $rows, 'user_' . $this->userId);
    }
}

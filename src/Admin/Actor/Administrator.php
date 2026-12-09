<?php

declare(strict_types=1);

namespace App\Admin\Actor;

use App\ThirdParty\Notifications\Chat\ChatPlatform;

final readonly class Administrator
{
    private const ACCOUNT_SEPARATOR = ', ';

    /**
     * @param list<PlatformAccount> $accounts
     */
    public function __construct(
        public string $id,
        public string $displayName,
        public AdminRole $role,
        public array $accounts,
    ) {
    }

    public function hasAccount(ChatPlatform $platform, string $externalId): bool
    {
        foreach ($this->accounts as $account) {
            if ($account->matches($platform, $externalId)) {
                return true;
            }
        }

        return false;
    }

    public function accountOn(ChatPlatform $platform): ?PlatformAccount
    {
        foreach ($this->accounts as $account) {
            if ($account->platform === $platform) {
                return $account;
            }
        }

        return null;
    }

    public function accountsLabel(): string
    {
        return implode(self::ACCOUNT_SEPARATOR, array_map(
            static fn (PlatformAccount $account): string => $account->label(),
            $this->accounts,
        ));
    }
}

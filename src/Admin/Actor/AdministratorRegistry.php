<?php

declare(strict_types=1);

namespace App\Admin\Actor;

use App\ThirdParty\ACF\Options\OptionsNotifications;
use App\ThirdParty\Notifications\Chat\ChatPlatform;

final class AdministratorRegistry
{
    /** @var list<Administrator>|null */
    private ?array $cache = null;

    public function roleForAccount(ChatPlatform $platform, string $externalId): ?AdminRole
    {
        return $this->administratorFor($platform, $externalId)?->role;
    }

    public function administratorFor(ChatPlatform $platform, string $externalId): ?Administrator
    {
        if ($externalId === '') {
            return null;
        }

        foreach ($this->all() as $administrator) {
            if ($administrator->hasAccount($platform, $externalId)) {
                return $administrator;
            }
        }

        return null;
    }

    /**
     * @return list<Administrator>
     */
    public function all(): array
    {
        if ($this->cache !== null) {
            return $this->cache;
        }

        if (!function_exists('get_field')) {
            return $this->cache = [];
        }

        $root = get_field(OptionsNotifications::GROUP, 'option');
        $root = is_array($root) ? $root : [];

        return $this->cache = $this->fromAdministratorRows($root[OptionsNotifications::ADMINISTRATORS] ?? []);
    }

    public function flush(): void
    {
        $this->cache = null;
    }

    /**
     * @return list<Administrator>
     */
    private function fromAdministratorRows(mixed $rows): array
    {
        $administrators = [];
        foreach (is_array($rows) ? $rows : [] as $row) {
            if (!is_array($row)) {
                continue;
            }

            $accounts = $this->accounts($row[OptionsNotifications::ADMINISTRATOR_ACCOUNTS] ?? []);
            if ($accounts === []) {
                continue;
            }

            $administrators[] = new Administrator(
                id: $this->identity($accounts),
                displayName: trim((string) ($row[OptionsNotifications::ADMINISTRATOR_NAME] ?? '')),
                role: AdminRole::tryFrom((string) ($row[OptionsNotifications::ADMINISTRATOR_ROLE] ?? '')) ?? AdminRole::Staff,
                accounts: $accounts,
            );
        }

        return $administrators;
    }

    /**
     * @return list<PlatformAccount>
     */
    private function accounts(mixed $rows): array
    {
        $accounts = [];
        foreach (is_array($rows) ? $rows : [] as $row) {
            if (!is_array($row)) {
                continue;
            }

            $platform = ChatPlatform::tryFrom((string) ($row[OptionsNotifications::ACCOUNT_PLATFORM] ?? ''));
            $externalId = trim((string) ($row[OptionsNotifications::ACCOUNT_EXTERNAL_ID] ?? ''));
            if ($platform === null || $externalId === '') {
                continue;
            }

            $accounts[] = new PlatformAccount($platform, $externalId);
        }

        return $accounts;
    }

    /**
     * @param non-empty-list<PlatformAccount> $accounts
     */
    private function identity(array $accounts): string
    {
        foreach (ChatPlatform::cases() as $platform) {
            $externalIds = [];
            foreach ($accounts as $account) {
                if ($account->platform === $platform) {
                    $externalIds[] = $account->externalId;
                }
            }

            if ($externalIds !== []) {
                sort($externalIds, SORT_STRING);

                return (new PlatformAccount($platform, $externalIds[0]))->key();
            }
        }

        return $accounts[0]->key();
    }
}

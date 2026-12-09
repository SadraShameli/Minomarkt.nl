<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

use App\Core\Config\OptionsRepository;
use App\Core\Config\Section\LoyaltyOptions;

final class LoyaltyExpiry
{
    public function __construct(private readonly OptionsRepository $options = new OptionsRepository())
    {
    }

    public function expireUser(int $userId): int
    {
        $config = $this->options->loyalty();
        $mode = $config->expiryMode();
        if ($mode === ExpiryMode::Never || LoyaltyAccount::loadFor($userId)->balance() <= 0) {
            return 0;
        }

        return LoyaltyAccount::withLock($userId, fn (LoyaltyAccount $account): int => $this->expire($account, $mode, $config));
    }

    public static function preview(LoyaltyAccount $account, LoyaltyOptions $config): ?LoyaltyExpiryPreview
    {
        $mode = $config->expiryMode();
        $balance = $account->balance();
        if ($mode === ExpiryMode::Never || $balance === 0) {
            return null;
        }

        if ($mode === ExpiryMode::Inactivity) {
            $at = self::inactivityAt($account, $config);

            return $at !== null ? new LoyaltyExpiryPreview($at, $balance) : null;
        }

        $ledger = LoyaltyLotLedger::fromAccount($account);
        $next = $ledger->nextExpiryDate();
        $at = self::localDate($next);

        return $at !== null && $next !== null ? new LoyaltyExpiryPreview($at, min($balance, $ledger->expiringBy($next))) : null;
    }

    private function expire(LoyaltyAccount $account, ExpiryMode $mode, LoyaltyOptions $config): int
    {
        if ($account->balance() <= 0) {
            return 0;
        }

        $now = current_datetime();
        $date = $now->format('Y-m-d H:i:s');
        $expired = $mode === ExpiryMode::Inactivity
            ? $this->inactivityExpiry($account, $config, $now)
            : $this->rollingExpiry($account, $date);

        if ($expired <= 0) {
            return 0;
        }

        $account->append(new LoyaltyEntry(
            type: LedgerEntryType::Expired,
            points: -$expired,
            orderId: 0,
            date: $date,
            expiresAt: null,
        ));

        return $expired;
    }

    private function inactivityExpiry(LoyaltyAccount $account, LoyaltyOptions $config, \DateTimeImmutable $now): int
    {
        $at = self::inactivityAt($account, $config);

        return $at !== null && $at <= $now ? $account->balance() : 0;
    }

    private static function inactivityAt(LoyaltyAccount $account, LoyaltyOptions $config): ?\DateTimeImmutable
    {
        $last = '';
        foreach ($account->entries() as $entry) {
            if ($entry->date > $last) {
                $last = $entry->date;
            }
        }

        $at = self::localDate($last);

        return $at?->setTimestamp($at->getTimestamp() + $config->expiryDays() * DAY_IN_SECONDS);
    }

    private static function localDate(?string $date): ?\DateTimeImmutable
    {
        if ($date === null) {
            return null;
        }

        $at = \DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', $date, wp_timezone());

        return $at !== false && $at->format('Y-m-d H:i:s') === $date ? $at : null;
    }

    private function rollingExpiry(LoyaltyAccount $account, string $now): int
    {
        return min($account->balance(), LoyaltyLotLedger::fromAccount($account)->expiringBy($now));
    }
}

<?php

declare(strict_types=1);

namespace App\Customer\Privacy;

use App\Customer\ConfirmedEmail;
use App\ThirdParty\Account\CustomerLinkStore;
use App\ThirdParty\Account\EmailChange;

final class EmailHistoryPersonalData implements PersonalDataSource
{
    private const string GROUP_ID = 'mino-e-mailadressen';

    public function __construct(private readonly CustomerLinkStore $links = new CustomerLinkStore())
    {
    }

    public function export(int $userId): array
    {
        $items = [];
        foreach ($this->links->all($userId) as $name => $change) {
            $items[] = new PersonalDataItem(self::GROUP_ID, __('Gewijzigde e-mailadressen', 'minomarkt'), $name, [
                new PersonalDataField(__('Oud e-mailadres', 'minomarkt'), (string) ($change['old'] ?? '')),
                new PersonalDataField(__('Nieuw e-mailadres', 'minomarkt'), (string) ($change['new'] ?? '')),
            ]);
        }

        return $items;
    }

    public function erase(int $userId): ErasureResult
    {
        $hadHistory = $this->links->all($userId) !== [];
        $this->links->forgetSince($userId, 0);
        EmailChange::cancel($userId);
        ConfirmedEmail::forget($userId);

        return new ErasureResult($hadHistory, false);
    }
}

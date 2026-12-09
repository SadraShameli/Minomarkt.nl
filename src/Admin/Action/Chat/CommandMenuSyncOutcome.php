<?php

declare(strict_types=1);

namespace App\Admin\Action\Chat;

use App\Admin\Action\AdminActionOutcome;
use App\ThirdParty\Notifications\Chat\ChatPlatform;

final readonly class CommandMenuSyncOutcome implements AdminActionOutcome
{
    /**
     * @param list<ChatPlatform> $platforms
     */
    public function __construct(public array $platforms)
    {
    }

    /**
     * @return array<string, string>
     */
    public function auditFields(): array
    {
        return [
            'platforms' => implode(',', array_map(static fn (ChatPlatform $platform): string => $platform->value, $this->platforms)),
        ];
    }
}

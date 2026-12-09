<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

use App\ThirdParty\Notifications\Chat\ChatPlatform;

final readonly class IncomingActor
{
    public function __construct(
        public ChatPlatform $platform,
        public string $externalId,
        public string $displayName,
    ) {
    }
}

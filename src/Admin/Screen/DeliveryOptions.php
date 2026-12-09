<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\ThirdParty\Notifications\Chat\ChatTopic;

final readonly class DeliveryOptions
{
    public function __construct(
        public Notify $notify = Notify::Sound,
        public bool $protectContent = false,
        public ?ChatTopic $topic = null,
    ) {
    }
}

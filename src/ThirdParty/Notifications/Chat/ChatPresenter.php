<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

use App\Admin\Interaction\Ack;
use App\Admin\Screen\Screen;

interface ChatPresenter
{
    public function platform(): ChatPlatform;

    public function present(Screen $screen): PlatformMessage;

    public function presentAck(Ack $ack): PlatformAck;
}

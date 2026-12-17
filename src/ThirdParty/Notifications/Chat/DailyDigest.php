<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

use App\Admin\Screen\AnalyticsReportScreen;
use App\Admin\Screen\EveningReportScreen;
use App\Admin\Screen\MorningReportScreen;

final readonly class DailyDigest
{
    public function __construct(
        private ChatNotificationRegistry $registry,
        private MorningReportScreen $morning,
        private EveningReportScreen $evening,
        private AnalyticsReportScreen $analytics,
    ) {
    }

    public function sendMorning(): bool
    {
        $sent = $this->registry->dispatch(ChatNotificationPayload::staffBroadcast($this->morning->broadcast(), ChatTopic::Reports));
        foreach ($this->analytics->broadcasts() as $screen) {
            $sent = $this->registry->dispatch(ChatNotificationPayload::staffBroadcast($screen, ChatTopic::Reports)) && $sent;
        }

        return $sent;
    }

    public function sendEvening(): bool
    {
        return $this->registry->dispatch(ChatNotificationPayload::staffBroadcast($this->evening->broadcast(), ChatTopic::Reports));
    }
}

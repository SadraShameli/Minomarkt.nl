<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Sms;

use App\Admin\Interaction\SystemScreens;
use App\Core\Config\OptionsRepository;
use App\Order\Order;
use App\ThirdParty\Notifications\Chat\ChatNotificationPayload;
use App\ThirdParty\Notifications\Chat\ChatNotificationRegistry;
use App\ThirdParty\Notifications\Chat\ChatTopic;

final readonly class CustomerSmsNotifier
{
    private const NOTE_MAX_LENGTH = 200;

    private OptionsRepository $options;

    public function __construct(
        private SmsGatewayInterface $gateway,
        private ChatNotificationRegistry $staff,
        ?OptionsRepository $options = null,
    ) {
        $this->options = $options ?? OptionsRepository::instance();
    }

    public function send(Order $order, string $message, SmsPurpose $purpose): SmsOutcome
    {
        if (!$this->options->api()->smsEnabled()) {
            return SmsOutcome::Disabled;
        }

        if (!$this->gateway->isConfigured()) {
            return SmsOutcome::NotConfigured;
        }

        $input = $order->effectivePhone();
        if ($input === '') {
            $this->escalate($order, $purpose, $input, SmsOutcome::NoPhone, SmsOutcome::NoPhone->reason());

            return SmsOutcome::NoPhone;
        }

        $phone = PhoneNumber::fromInput($input);
        if ($phone === null) {
            $this->escalate($order, $purpose, $input, SmsOutcome::InvalidPhone, SmsOutcome::InvalidPhone->reason());

            return SmsOutcome::InvalidPhone;
        }

        $result = $this->gateway->send($phone->e164(), $message);
        if ($result !== true) {
            $detail = is_wp_error($result)
                ? sprintf('%s: %s', $result->get_error_code(), $result->get_error_message())
                : 'sms_send_failed';
            $this->escalate($order, $purpose, $input, SmsOutcome::Failed, $detail);

            return SmsOutcome::Failed;
        }

        $order->wc()->add_order_note(sprintf(__('SMS %s verstuurd.', 'minomarkt'), $purpose->label()));

        return SmsOutcome::Sent;
    }

    private function escalate(Order $order, SmsPurpose $purpose, string $phone, SmsOutcome $outcome, string $detail): void
    {
        $note = $this->noteFailure($order, $purpose, $detail);
        error_log(sprintf('[Mino SMS] order=%d: %s', $order->id(), $note));

        $alert = SystemScreens::smsFailed($order, $purpose->label(), $outcome->reason(), $phone);

        if (!$this->staff->dispatch(ChatNotificationPayload::staffBroadcast($alert, ChatTopic::Alerts))) {
            error_log(sprintf('[Mino SMS] order=%d: no staff chat received the failure alert', $order->id()));
        }
    }

    private function noteFailure(Order $order, SmsPurpose $purpose, string $detail): string
    {
        $note = mb_substr(
            sprintf(__('SMS %1$s niet verstuurd: %2$s', 'minomarkt'), $purpose->label(), $detail),
            0,
            self::NOTE_MAX_LENGTH,
        );
        $order->wc()->add_order_note($note);

        return $note;
    }
}

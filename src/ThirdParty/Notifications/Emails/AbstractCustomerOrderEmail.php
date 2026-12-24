<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

use App\Order\OrderHook;
use App\Order\Order;
use App\Helpers\DatabaseLock;
use App\Helpers\DatabaseLockScope;
use Timber\Timber;

abstract class AbstractCustomerOrderEmail extends \WC_Email
{
    public function __construct()
    {
        $this->customer_email = true;
        $this->id = $this->emailId();
        $this->title = $this->emailTitle();
        $this->description = $this->emailDescription();
        $this->placeholders = $this->defaultPlaceholders();

        $this->bindTriggers();

        parent::__construct();
    }

    abstract protected function emailId(): string;

    abstract protected function emailTitle(): string;

    abstract protected function emailDescription(): string;

    /**
     * @return array<string, string>
     */
    protected function defaultPlaceholders(): array
    {
        return ['{order_number}' => ''];
    }

    protected function bindTriggers(): void
    {
        foreach ($this->triggerHooks() as $hook) {
            add_action($hook->notification(), [$this, 'trigger'], 10, 2);
        }
    }

    /**
     * @return list<OrderHook>
     */
    protected function triggerHooks(): array
    {
        return [];
    }

    public function trigger(int $orderId, ?\WC_Order $order = null): void
    {
        $this->submit($orderId, $order);
    }

    public function submit(int $orderId, ?\WC_Order $order = null): EmailSubmissionOutcome
    {
        try {
            $this->setup_locale();
            if ($order === null && $orderId > 0) {
                $order = wc_get_order($orderId);
            }
            if (!$order instanceof \WC_Order || !$this->shouldSend($order)) {
                return EmailSubmissionOutcome::Ineligible;
            }
            if ($order->get_billing_email() === '') {
                return EmailSubmissionOutcome::MissingRecipient;
            }

            $this->prepare($order);
            if (!$this->is_enabled()) {
                return EmailSubmissionOutcome::Disabled;
            }
            $recipient = $this->get_recipient();
            if (!$recipient) {
                return EmailSubmissionOutcome::MissingRecipient;
            }

            return $this->send($recipient, $this->get_subject(), $this->get_content(), $this->get_headers(), $this->get_attachments())
                ? EmailSubmissionOutcome::Accepted
                : EmailSubmissionOutcome::Failed;
        } catch (\Throwable $error) {
            wc_get_logger()->error('Customer email submission failed.', ['source' => 'mino-email', 'email' => $this->emailId(), 'order' => $orderId, 'exception' => $error::class]);

            return EmailSubmissionOutcome::Failed;
        } finally {
            $this->restore_locale();
        }
    }

    /**
     * @template T
     * @param \Closure(\WC_Order): T $work
     * @return T
     */
    public function withLockedOrder(int $orderId, \Closure $work): mixed
    {
        $emailId = $this->emailId();

        return DatabaseLock::run(
            DatabaseLockScope::CustomerEmail,
            $emailId . ':order:' . $orderId,
            static function () use ($emailId, $orderId, $work) {
                $order = Order::findFresh($orderId)?->wc();
                if ($order === null) {
                    throw new EmailSubmissionFailed(EmailSubmissionOutcome::Ineligible);
                }

                return DatabaseLock::run(
                    DatabaseLockScope::CustomerEmail,
                    $emailId . ':recipient:' . hash('sha256', strtolower(trim($order->get_billing_email()))),
                    static fn () => $work($order),
                    static fn (): never => throw new EmailSubmissionFailed(EmailSubmissionOutcome::Busy),
                );
            },
            static fn (): never => throw new EmailSubmissionFailed(EmailSubmissionOutcome::Busy),
        );
    }

    protected function shouldSend(\WC_Order $order): bool
    {
        return true;
    }

    protected function prepare(\WC_Order $order): void
    {
        $this->object = $order;
        $this->recipient = $order->get_billing_email();
        $this->placeholders['{order_number}'] = (string) $order->get_order_number();
    }

    /**
     * @param array<string, mixed> $context
     */
    final protected function renderHtml(string $template, array $context): string
    {
        $order = $this->object;
        if (!$order instanceof \WC_Order) {
            return '';
        }

        return (string) Timber::compile($template, EmailBrand::context() + ['heading' => $this->get_heading()] + $context);
    }

    /**
     * @param non-empty-string $action
     */
    final protected function captureAction(string $action, \WC_Order $order, bool $plain): string
    {
        ob_start();
        do_action($action, $order, false, $plain, $this);

        return (string) ob_get_clean();
    }

    /**
     * @param callable(\WC_Order): void $detailsBlock
     */
    final protected function renderPlain(\WC_Order $order, string $intro, callable $detailsBlock): string
    {
        ob_start();
        echo "= = = = = = = = = = = = = = = = = = = = = = = = = = = = = = = = =\n\n";
        echo esc_html($this->get_heading()) . "\n\n";
        echo "= = = = = = = = = = = = = = = = = = = = = = = = = = = = = = = = =\n\n";
        echo sprintf(esc_html__('Hallo %s,', 'minomarkt'), esc_html($order->get_billing_first_name())) . "\n\n";
        echo $intro . "\n\n";
        echo "----------\n\n";
        $detailsBlock($order);
        $additional = (string) $this->get_additional_content();
        if ($additional !== '') {
            echo "\n----------\n\n" . esc_html(wp_strip_all_tags($additional)) . "\n\n";
        }
        echo "\n= = = = = = = = = = = = = = = = = = = = = = = = = = = = = = = = =";

        return (string) ob_get_clean();
    }
}

<?php

declare(strict_types=1);

namespace App\Cli;

use App\Core\Config\OptionsRepository;
use App\Core\Config\Section\ReviewOptions;
use App\Core\ServiceList;
use App\Order\OrderMeta;
use App\ThirdParty\Checkout\MarketingNotice;
use App\ThirdParty\Notifications\Emails\ReviewRequestEmail;
use App\ThirdParty\Notifications\Emails\EmailSubmissionOutcome;
use App\ThirdParty\Notifications\Emails\EmailSubmissionFailed;
use App\ThirdParty\Notifications\ReviewRequest\ReviewRequestEligibility;
use App\ThirdParty\Notifications\ReviewRequest\ReviewRequestOutcome;
use App\ThirdParty\Woo\Reviews\ReviewStatusQuery;

final class ReviewRequestCommand extends Command
{
    protected string $name = 'mino reviews request';

    protected string $shortDesc = 'Send the review request email for picked-up orders whose pickup slot ended between 7 days and the configured delay ago. --dry-run changes nothing. --order=<id> ignores the time window and any stored outcome, but never the opt-out, consent or cooldown checks.';

    public function handle(array $args, array $assoc): void
    {
        if (!in_array(MarketingNotice::class, ServiceList::classes(), true)) {
            \WP_CLI::error('The checkout marketing notice is not active, so no order has a consent record. No review requests were sent.');
            return;
        }

        $email = \WC()->mailer()->get_emails()['Mino_Review_Request_Email'] ?? null;
        if (!$email instanceof ReviewRequestEmail) {
            \WP_CLI::error('ReviewRequestEmail is not registered.');
            return;
        }

        if (!$email->is_enabled()) {
            \WP_CLI::error('The "Verzoek om beoordeling" email is disabled in WooCommerce > Settings > Emails.');
            return;
        }

        $options = OptionsRepository::instance()->reviews();
        if ($options->googleReviewUrl() === '') {
            \WP_CLI::warning('No Google review link is set in Beoordelingen, so the email only links to product reviews.');
        }

        $dryRun = (bool) \WP_CLI\Utils\get_flag_value($assoc, 'dry-run', false);
        $orderId = (int) \WP_CLI\Utils\get_flag_value($assoc, 'order', 0);
        $now = new \DateTimeImmutable('now', wp_timezone());

        $orders = $orderId > 0 ? $this->single($orderId) : $this->due($options, $now);
        if ($orders === []) {
            \WP_CLI::log('No review requests due.');
            return;
        }

        $counts = [];
        $failed = [];
        foreach ($orders as $order) {
            $id = (int) $order->get_id();

            try {
                $outcome = $dryRun
                    ? ReviewRequestEligibility::skipReason($order, $options, $now) ?? ReviewRequestOutcome::Sent
                    : $email->withLockedOrder($id, function (\WC_Order $fresh) use ($email, $options, $now, $orderId): ReviewRequestOutcome {
                        if ($orderId === 0 && (string) $fresh->get_meta(OrderMeta::REVIEW_REQUEST_OUTCOME->value) !== '') {
                            return ReviewRequestOutcome::RecentlyAsked;
                        }
                        $outcome = ReviewRequestEligibility::skipReason($fresh, $options, $now) ?? ReviewRequestOutcome::Sent;
                        $this->apply($email, $fresh, $outcome, $now);

                        return $outcome;
                    });

                \WP_CLI::log(sprintf('#%d %s%s', $id, $dryRun ? '(dry run) ' : '', $outcome->label()));
                $counts[$outcome->value] = ($counts[$outcome->value] ?? 0) + 1;
            } catch (\Throwable $exception) {
                \WP_CLI::warning(sprintf('#%d failed: %s', $id, $exception->getMessage()));
                $failed[] = $id;
            }
        }

        $summary = sprintf(
            '%s %s.',
            $dryRun ? 'Dry run, nothing saved or sent. Would be:' : 'Review requests:',
            $counts === [] ? 'none' : implode(', ', array_map(
                static fn (string $outcome, int $count): string => sprintf('%s %d', $outcome, $count),
                array_keys($counts),
                $counts,
            )),
        );

        if ($failed === []) {
            \WP_CLI::success($summary);
            return;
        }

        \WP_CLI::error(sprintf(
            '%s %d failed: #%s. Their outcome was not stored, so the next run tries them again.',
            $summary,
            count($failed),
            implode(', #', $failed),
        ));
    }

    /**
     * @return array<int, \WC_Order>
     */
    private function single(int $orderId): array
    {
        $order = wc_get_order($orderId);
        if (!$order instanceof \WC_Order) {
            \WP_CLI::error(sprintf('Order %d does not exist.', $orderId));
            return [];
        }

        return [$order];
    }

    /**
     * @return array<int, \WC_Order>
     */
    private function due(ReviewOptions $options, \DateTimeImmutable $now): array
    {
        $delayHours = $options->requestDelayHours();
        if ($delayHours >= ReviewStatusQuery::MAX_AGE_DAYS * 24) {
            \WP_CLI::error(sprintf(
                'The review request delay (%d hours) is not shorter than the %d-day window, so no order can ever qualify. Lower it in Beoordelingen.',
                $delayHours,
                ReviewStatusQuery::MAX_AGE_DAYS,
            ));
            return [];
        }

        return ReviewStatusQuery::due($options, $now);
    }

    private function apply(ReviewRequestEmail $email, \WC_Order $order, ReviewRequestOutcome $outcome, \DateTimeImmutable $now): void
    {
        if ($outcome !== ReviewRequestOutcome::Sent) {
            if (!$outcome->isFinal() || (string) $order->get_meta(OrderMeta::REVIEW_REQUEST_AT->value) !== '') {
                return;
            }

            $order->update_meta_data(OrderMeta::REVIEW_REQUEST_OUTCOME->value, $outcome->value);
            $order->save();
            return;
        }

        $submitted = $email->submit((int) $order->get_id(), $order);
        if ($submitted !== EmailSubmissionOutcome::Accepted) {
            throw new EmailSubmissionFailed($submitted);
        }
        $order->update_meta_data(OrderMeta::REVIEW_REQUEST_OUTCOME->value, $outcome->value);
        $order->update_meta_data(OrderMeta::REVIEW_REQUEST_AT->value, $now->format('Y-m-d H:i:s'));
        $order->save();
        $order->add_order_note(__('Beoordelingsverzoek verstuurd', 'minomarkt'));
    }
}

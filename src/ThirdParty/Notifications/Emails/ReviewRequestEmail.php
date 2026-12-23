<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

use App\Core\Config\OptionsRepository;
use App\Order\Order;
use App\ThirdParty\Account\ReorderLink;
use App\ThirdParty\Notifications\ReviewRequest\CompletedOrderStart;
use App\ThirdParty\Notifications\ReviewRequest\ReviewableProducts;
use App\ThirdParty\Notifications\ReviewRequest\ReviewRequestOptOut;

final class ReviewRequestEmail extends AbstractCustomerOrderEmail
{
    private const UTM_ARGS = ['utm_source' => 'review_request', 'utm_medium' => 'email'];

    private const REVIEWS_ANCHOR = '#reviews';

    protected function emailId(): string
    {
        return 'mino_review_request';
    }

    protected function emailTitle(): string
    {
        return __('Verzoek om beoordeling', 'minomarkt');
    }

    protected function emailDescription(): string
    {
        return __('Wordt na het afhalen verstuurd door wp mino reviews request.', 'minomarkt');
    }

    protected function bindTriggers(): void
    {
    }

    protected function shouldSend(\WC_Order $order): bool
    {
        return Order::from($order)->isHandedOver() && CompletedOrderStart::admits($order);
    }

    public function get_default_subject(): string
    {
        return __('[{site_title}] Hoe smaakte je bestelling #{order_number}?', 'minomarkt');
    }

    public function get_default_heading(): string
    {
        return __('Bedankt voor je bestelling', 'minomarkt');
    }

    public function get_headers(): string
    {
        $headers = (string) parent::get_headers();
        $order = $this->object;
        if (!$order instanceof \WC_Order) {
            return $headers;
        }

        return $headers
            . 'List-Unsubscribe: <' . esc_url_raw(ReviewRequestOptOut::urlFor($order)) . ">\r\n"
            . "List-Unsubscribe-Post: List-Unsubscribe=One-Click\r\n";
    }

    public function get_content_html(): string
    {
        $order = $this->object;
        if (!$order instanceof \WC_Order) {
            return '';
        }

        return $this->renderHtml('emails/customer-review-request.twig', [
            'first_name'         => $order->get_billing_first_name(),
            'products'           => self::productLinks($order),
            'google_review_url'  => OptionsRepository::instance()->reviews()->googleReviewUrl(),
            'reorder_url'        => ReorderLink::url($order),
            'unsubscribe_url'    => ReviewRequestOptOut::urlFor($order),
            'additional_content' => $this->get_additional_content(),
        ]);
    }

    public function get_content_plain(): string
    {
        $order = $this->object;
        if (!$order instanceof \WC_Order) {
            return '';
        }

        $intro = esc_html__('Bedankt dat je bij ons hebt besteld. We zijn benieuwd hoe het je heeft gesmaakt.', 'minomarkt');

        return $this->renderPlain($order, $intro, function (\WC_Order $order): void {
            $products = self::productLinks($order);
            if ($products !== []) {
                echo esc_html__('Wil je laten weten wat je ervan vond?', 'minomarkt') . "\n\n";
                foreach ($products as $product) {
                    echo sprintf(esc_html__('%s beoordelen', 'minomarkt'), esc_html($product->name)) . ': ' . esc_url($product->url) . "\n";
                }
                echo "\n";
            }

            $googleReviewUrl = OptionsRepository::instance()->reviews()->googleReviewUrl();
            if ($googleReviewUrl !== '') {
                echo esc_html__('Wil je je ervaring ook op Google delen? Dat helpt anderen ons te vinden.', 'minomarkt') . "\n";
                echo esc_html__('Schrijf een beoordeling op Google:', 'minomarkt') . ' ' . esc_url($googleReviewUrl) . "\n\n";
            }

            echo esc_html__('Bestel dit opnieuw:', 'minomarkt') . ' ' . esc_url(ReorderLink::url($order)) . "\n\n";
            echo esc_html__('Je krijgt deze e-mail omdat je bij ons een bestelling hebt afgehaald. Wil je geen beoordelingsverzoeken?', 'minomarkt') . "\n";
            echo esc_html__('Afmelden:', 'minomarkt') . ' ' . esc_url(ReviewRequestOptOut::urlFor($order)) . "\n";
        });
    }

    /**
     * @return list<ReviewProductLink>
     */
    private static function productLinks(\WC_Order $order): array
    {
        $links = [];
        foreach (ReviewableProducts::forOrder($order) as $productId) {
            $product = wc_get_product($productId);
            $permalink = get_permalink($productId);
            if (!$product instanceof \WC_Product || !is_string($permalink) || $permalink === '') {
                continue;
            }

            $links[] = new ReviewProductLink(
                html_entity_decode((string) $product->get_name(), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
                add_query_arg(self::UTM_ARGS, $permalink) . self::REVIEWS_ANCHOR,
                MailPhoto::forProduct($product),
            );
        }

        return $links;
    }
}

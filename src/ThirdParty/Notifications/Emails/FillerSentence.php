<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

enum FillerSentence: string
{
    case ThanksForReading = 'Thanks for reading.';
    case ThanksForShopping = 'Thanks for shopping with us.';
    case ThanksForUsingSite = 'Thanks for using {site_url}!';
    case CongratulationsOnSale = 'Congratulations on the sale!';
    case CongratulationsOnSaleClassic = 'Congratulations on the sale.';
    case SeeingYouSoon = 'We look forward to seeing you soon.';
    case SeeingYouAgain = 'We hope to see you again soon.';
    case FulfillingOrderSoon = 'We look forward to fulfilling your order soon.';
    case ThanksWithOrderHelp = 'Thanks again! If you need any help with your order, please contact us at {store_email}.';
    case ThanksWithReplyHelp = 'Thanks again for shopping with us. If you have any questions, reply to this email and we\'ll help out.';
    case HopeWithPaymentHelp = 'We hope they’ll be back soon! Read more about <a href="https://woocommerce.com/document/managing-orders/">troubleshooting failed payments</a>.';
    case HopeWithPaymentHelpClassic = 'Hopefully they’ll be back. Read more about <a href="https://woocommerce.com/document/managing-orders/">troubleshooting failed payments</a>.';

    public static function find(string $text): ?self
    {
        $text = trim($text);
        foreach (self::cases() as $sentence) {
            if (in_array($text, $sentence->wordings(), true)) {
                return $sentence;
            }
        }

        return null;
    }

    public function usefulPart(): string
    {
        return match ($this) {
            self::ThanksForReading,
            self::ThanksForShopping,
            self::ThanksForUsingSite,
            self::CongratulationsOnSale,
            self::CongratulationsOnSaleClassic,
            self::SeeingYouSoon,
            self::SeeingYouAgain,
            self::FulfillingOrderSoon => '',
            self::ThanksWithOrderHelp => __('Als je hulp nodig hebt met je bestelling, neem dan contact met ons op via {store_email}.', 'minomarkt'),
            self::ThanksWithReplyHelp => __('Als je vragen hebt, reageer dan op deze e-mail en wij helpen je verder.', 'minomarkt'),
            self::HopeWithPaymentHelp,
            self::HopeWithPaymentHelpClassic => __('Meer informatie over <a href="https://woocommerce.com/document/managing-orders/">problemen met mislukte betalingen oplossen</a>.', 'minomarkt'),
        };
    }

    /**
     * @return list<string>
     */
    private function wordings(): array
    {
        return [
            $this->value,
            __($this->value, 'woocommerce'),
            ...($this === self::CongratulationsOnSale ? ['Gefeliciteerd met de verkoop!'] : []),
        ];
    }
}

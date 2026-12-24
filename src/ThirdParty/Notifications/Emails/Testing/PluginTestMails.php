<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

use Automattic\WooCommerce\Admin\API\MobileAppQRLogin;
use Automattic\WooCommerce\Admin\ReportCSVEmail;
use Smush\Core\Bulk\Mail as ImagesOptimizedMail;
use WPMailSMTP\Reports\Emails\Summary as DeliverySummary;

final readonly class PluginTestMails implements TestMailSource
{
    private const string REPORT = 'orders';

    private const string IMAGES_MAIL_ID = 'wp_smush_background';

    public function __construct(private TestCustomer $customer)
    {
    }

    /**
     * @return list<TestMail>
     */
    public function mails(): array
    {
        $user = $this->customer->user;

        return [
            new TestMail('beheer-rapport-klaar', 'Beheer: WooCommerce-rapport klaar', static function () use ($user): void {
                WC()->mailer();
                (new ReportCSVEmail())->trigger($user->ID, self::REPORT, admin_url('?action=woocommerce_admin_download_report_csv&filename=test'));
            }),
            new TestMail('beheer-app-aangemeld', 'Beheer: WooCommerce-app aangemeld', static fn () => HiddenMethod::callOn(MobileAppQRLogin::class, 'send_sign_in_notification_email', $user, [
                'device' => ['brand' => 'Apple', 'model' => 'iPhone', 'os' => 'iOS', 'os_version' => '27.2', 'app_version' => WC()->version],
                'consumed_at' => time(),
                'ap_name' => 'WooCommerce',
            ])),
            ...(class_exists(ImagesOptimizedMail::class) ? [new TestMail('beheer-afbeeldingen-klaar', 'Beheer: afbeeldingen verkleind', static fn () => (new ImagesOptimizedMail(self::IMAGES_MAIL_ID))->send_email())] : []),
            ...(class_exists(DeliverySummary::class) ? [new TestMail('beheer-weekoverzicht-mail', 'Beheer: weekoverzicht van de e-mail', static fn () => (new DeliverySummary())->send())] : []),
        ];
    }
}

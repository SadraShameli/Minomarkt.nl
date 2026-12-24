<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

final readonly class WordPressTestMails implements TestMailSource
{
    private const string EXPORT = 'export_personal_data';

    private const string ERASURE = 'remove_personal_data';

    private const string COMPLETED = 'request-completed';

    private const string CORE_UPDATE_OPTION = 'auto_core_update_notified';

    public function __construct(private TestCustomer $customer)
    {
    }

    /**
     * @return list<TestMail>
     */
    public function mails(): array
    {
        require_once ABSPATH . 'wp-admin/includes/admin.php';
        require_once ABSPATH . 'wp-admin/includes/class-wp-upgrader.php';

        $user = $this->customer->user;

        return [
            new TestMail('wordpress-gegevens-inzien', 'WordPress: gegevens opvragen bevestigen', fn () => $this->withRequest(self::EXPORT, wp_send_user_request(...))),
            new TestMail('wordpress-gegevens-wissen', 'WordPress: gegevens wissen bevestigen', fn () => $this->withRequest(self::ERASURE, wp_send_user_request(...))),
            new TestMail('wordpress-gegevens-klaar', 'WordPress: gegevens klaar', fn () => $this->withRequest(self::EXPORT, static function (int $id): void {
                update_post_meta($id, '_export_file_name', 'wp-personal-data-file-test.zip');
                wp_privacy_send_personal_data_export_email($id);
            })),
            new TestMail('wordpress-gegevens-gewist', 'WordPress: gegevens gewist', fn () => $this->withRequest(self::ERASURE, static function (int $id): void {
                wp_update_post(['ID' => $id, 'post_status' => self::COMPLETED]);
                _wp_privacy_send_erasure_fulfillment_notification($id);
            })),
            new TestMail('beheer-gegevensverzoek', 'Beheer: gegevensverzoek bevestigd', fn () => $this->withRequest(self::EXPORT, _wp_privacy_send_request_confirmation_notification(...))),
            new TestMail('beheer-wordpress-nieuw-account', 'Beheer: WordPress nieuw account', static fn () => wp_new_user_notification($user->ID, null, 'admin')),
            new TestMail('beheer-wachtwoord-gewijzigd', 'Beheer: wachtwoord gewijzigd', fn () => $this->passwordChanged()),
            new TestMail('beheer-nieuwe-beoordeling', 'Beheer: nieuwe beoordeling', fn () => $this->withReview(static fn (int $id) => wp_notify_postauthor($id))),
            new TestMail('beheer-beoordeling-goedkeuren', 'Beheer: beoordeling goedkeuren', fn () => $this->withReview(static fn (int $id) => wp_notify_moderator($id))),
            new TestMail('beheer-plugins-bijgewerkt', 'Beheer: plugins bijgewerkt', static fn () => HiddenMethod::call(new \WP_Automatic_Updater(), 'send_plugin_theme_email', 'success', ['plugin' => [self::pluginUpdate()]], [])),
            new TestMail('beheer-plugins-mislukt', 'Beheer: plugin-update mislukt', static fn () => HiddenMethod::call(new \WP_Automatic_Updater(), 'send_plugin_theme_email', 'mixed', ['plugin' => [self::pluginUpdate()]], ['plugin' => [self::pluginUpdate()]])),
            new TestMail('beheer-wordpress-bijgewerkt', 'Beheer: WordPress bijgewerkt', static fn () => self::coreUpdate('success')),
            new TestMail('beheer-technisch-probleem', 'Beheer: technisch probleem', static fn () => self::fatalError()),
        ];
    }

    /**
     * @param \Closure(int): mixed $send
     */
    private function withRequest(string $action, \Closure $send): void
    {
        $id = wp_create_user_request($this->customer->user->user_email, $action, [], 'confirmed');
        if (is_wp_error($id)) {
            throw new \RuntimeException($id->get_error_message());
        }

        try {
            $send($id);
        } finally {
            wp_delete_post($id, true);
        }
    }

    /**
     * @param \Closure(int): mixed $send
     */
    private function withReview(\Closure $send): void
    {
        $ids = get_comments(['type' => 'review', 'number' => 1, 'fields' => 'ids']);
        if (!is_array($ids) || !is_int($ids[0] ?? null)) {
            throw new \RuntimeException('There is no product review yet.');
        }

        $customer = $this->customer;
        $anonymise = static function (\WP_Comment $comment) use ($customer): \WP_Comment {
            $comment = clone $comment;
            $comment->comment_author = $customer->fullName();
            $comment->comment_author_email = $customer->user->user_email;
            $comment->comment_author_IP = '127.0.0.1';
            $comment->comment_author_url = '';
            $comment->user_id = (string) $customer->user->ID;

            return $comment;
        };
        $recipients = static fn (): array => [$customer->user->user_email];

        add_filter('get_comment', $anonymise);
        add_filter('comment_notification_recipients', $recipients);
        add_filter('comment_notification_notify_author', '__return_true');

        try {
            $send($ids[0]);
        } finally {
            remove_filter('get_comment', $anonymise);
            remove_filter('comment_notification_recipients', $recipients);
            remove_filter('comment_notification_notify_author', '__return_true');
        }
    }

    private function passwordChanged(): void
    {
        $user = $this->customer->user;
        $otherAdmin = static fn (): string => 'beheer@example.com';

        add_filter('pre_option_admin_email', $otherAdmin);

        try {
            wp_password_change_notification($user);
        } finally {
            remove_filter('pre_option_admin_email', $otherAdmin);
        }
    }

    public static function coreUpdate(string $result): void
    {
        $version = get_bloginfo('version');

        StoredValue::keepSiteOption(
            self::CORE_UPDATE_OPTION,
            static fn () => HiddenMethod::call(new \WP_Automatic_Updater(), 'send_email', $result, (object) ['current' => $version, 'version' => $version, 'response' => 'latest']),
        );
    }

    private static function fatalError(): void
    {
        $_SERVER['REQUEST_URI'] ??= '/';

        $links = new class (new \WP_Recovery_Mode_Cookie_Service(), new \WP_Recovery_Mode_Key_Service()) extends \WP_Recovery_Mode_Link_Service {
            public function generate_url()
            {
                return add_query_arg(['action' => self::LOGIN_ACTION_ENTER, 'rm_token' => 'test', 'rm_key' => 'test'], wp_login_url());
            }
        };

        HiddenMethod::call(
            new \WP_Recovery_Mode_Email_Service($links),
            'send_recovery_mode_email',
            DAY_IN_SECONDS,
            ['type' => E_ERROR, 'file' => WP_PLUGIN_DIR . '/woocommerce/woocommerce.php', 'line' => 42, 'message' => 'Uncaught Error: Call to undefined function example()'],
            ['slug' => 'woocommerce', 'type' => 'plugin'],
        );
    }

    private static function pluginUpdate(): \stdClass
    {
        $version = WC()->version;

        return (object) [
            'name' => 'WooCommerce',
            'result' => true,
            'item' => (object) ['plugin' => 'woocommerce/woocommerce.php', 'slug' => 'woocommerce', 'current_version' => $version, 'new_version' => $version, 'url' => 'https://woocommerce.com/'],
        ];
    }
}

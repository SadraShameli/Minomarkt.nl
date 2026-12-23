<?php

declare(strict_types=1);

namespace App\Profiling;

use App\Core\Bootable;
use App\Core\Http\PostRequest;
use Timber\Timber;

final class ProfilerPage implements Bootable
{
    private const string SLUG = 'mino-snelheidsmeting';

    private const string PARENT = 'tools.php';

    private const string CAPABILITY = 'manage_options';

    private const string ACTION = 'mino_profiler';

    private const string RESULT = 'melding';

    public function __construct(private readonly ProfileSwitch $switch = new ProfileSwitch())
    {
    }

    public function boot(): void
    {
        add_action('admin_menu', [$this, 'register']);
        add_action('admin_post_' . self::ACTION, [$this, 'change']);
    }

    public function register(): void
    {
        $title = __('Snelheidsmeting', 'minomarkt');
        add_submenu_page(self::PARENT, $title, $title, self::CAPABILITY, self::SLUG, [$this, 'render']);
    }

    public function render(): void
    {
        $store = ProfileStore::fromEnvironment();
        $result = $_GET[self::RESULT] ?? '';
        echo (string) Timber::compile('admin/profiler/dashboard.twig', [
            'title' => __('Snelheidsmeting', 'minomarkt'),
            'engine' => EngineKey::available(),
            'session' => (new SessionStore())->current(),
            'runs' => $store->runs(),
            'usage' => $store->usage(),
            'limits' => $store->limits,
            'kinds' => RequestKind::cases(),
            'defaultMinutes' => ProfileSession::DEFAULT_MINUTES,
            'maxMinutes' => ProfileSession::MAX_MINUTES,
            'defaultShare' => ProfileSession::DEFAULT_SHARE,
            'result' => ProfilerResult::tryFrom(is_string($result) ? $result : ''),
            'actionUrl' => admin_url('admin-post.php'),
            'action' => self::ACTION,
        ]);
    }

    public function change(): void
    {
        check_admin_referer(self::ACTION);
        if (!current_user_can(self::CAPABILITY)) {
            wp_die(esc_html__('Geen toegang.', 'minomarkt'), '', ['response' => 403]);
        }

        $result = match (ProfilerOperation::tryFrom(PostRequest::text('operation'))) {
            ProfilerOperation::Start => $this->start(),
            ProfilerOperation::Stop => $this->stop(),
            ProfilerOperation::Delete => $this->delete(),
            null => ProfilerResult::Failed,
        };

        wp_safe_redirect(add_query_arg(['page' => self::SLUG, self::RESULT => $result->value], admin_url(self::PARENT)));
        exit;
    }

    private function start(): ProfilerResult
    {
        if (EngineKey::available() === null) {
            return ProfilerResult::Failed;
        }

        try {
            $this->switch->start(ProfileSession::open(
                time(),
                wp_get_environment_type(),
                PostRequest::int('minutes', ProfileSession::DEFAULT_MINUTES),
                (float) PostRequest::text('share', (string) ProfileSession::DEFAULT_SHARE),
                RequestKind::tryFrom(PostRequest::text('kind')),
                PostRequest::absInt('minimum'),
            ));
        } catch (ProfileStorageFailed $error) {
            error_log('[Mino Profiler] Not switched on: ' . $error->getMessage());

            return ProfilerResult::Failed;
        }

        return ProfilerResult::Started;
    }

    private function stop(): ProfilerResult
    {
        $this->switch->stop();

        return ProfilerResult::Stopped;
    }

    private function delete(): ProfilerResult
    {
        $store = ProfileStore::fromEnvironment();
        foreach ($store->runs() as $run) {
            $store->delete($run->name);
        }

        return ProfilerResult::Deleted;
    }
}

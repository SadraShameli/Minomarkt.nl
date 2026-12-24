<?php

declare(strict_types=1);

if ( 'cli' !== PHP_SAPI ) {
	exit;
}

if ( ! defined( 'ABSPATH' ) ) {
	define( 'ABSPATH', '/tmp/' );
}
define( 'MB_IN_BYTES', 1048576 );

function __( $t, $d = null ) { return $t; }
function esc_attr( $t ) { return htmlspecialchars( (string) $t, ENT_QUOTES ); }
function esc_url( $t ) { return htmlspecialchars( (string) $t, ENT_QUOTES ); }
function esc_html_e( $t, $d = null ) { echo htmlspecialchars( $t, ENT_QUOTES ); }
function esc_attr_e( $t, $d = null ) { echo htmlspecialchars( $t, ENT_QUOTES ); }
function acf_enqueue_uploader() { $GLOBALS['UPLOADER_ENQUEUED'] = true; }
function acf_get_setting( $k ) { return 'uploader' === $k ? ( $GLOBALS['UPLOADER_SETTING'] ?? 'wp' ) : null; }
function acf_render_field_setting( $f, $a ) { $GLOBALS['RENDERED_SETTINGS'][] = $a['name']; }
function acf_get_image_sizes() { return array( 'large' => 'Large' ); }
function size_format( $b, $d = 0 ) { return round( $b / 1048576, $d ) . ' MB'; }

$GLOBALS['IMAGES'] = array(
	42  => array( 'https://example.test/img-large.jpg', 1200, 800 ),
	500 => array( 'https://example.test/img-missing-file.jpg', 1200, 800 ),
);
$GLOBALS['ATTACHED_FILES'] = array( 42 => __FILE__ );
function wp_attachment_is_image( $id ) { return isset( $GLOBALS['IMAGES'][ (int) $id ] ); }
function wp_get_attachment_image_src( $id, $size = 'full' ) {
	return $GLOBALS['IMAGES'][ (int) $id ] ?? false;
}
function get_attached_file( $id ) {
	return $GLOBALS['ATTACHED_FILES'][ (int) $id ] ?? '/nonexistent/path/does-not-exist.jpg';
}

class acf_field {
	public $name = ''; public $label = ''; public $category = 'basic';
	public $defaults = array(); public $l10n = array();
	public $supports = array( 'escaping_html' => false, 'required' => true );
	public function __construct() {}
}

class Loader {
	public $settings = array( 'version' => '2.0.0', 'url' => '/plugins/acf-focuspoint/', 'path' => '' );
	public $field;
	public function load( $path ) {
		$this->settings['path'] = $path;
		include $path . 'fields/class-acffp-acf-field-focuspoint-v5.php';
		$this->field = new acffp_acf_field_focuspoint( $this->settings );
		return $this->field;
	}
}

<?php

declare(strict_types=1);

if ( 'cli' !== PHP_SAPI ) {
	exit;
}

require __DIR__ . '/bootstrap.php';
$loader = new Loader();
$f = $loader->load( dirname( __DIR__ ) . '/' );

$fails = 0;
function ck( $ok, $why ) { global $fails; echo ( $ok ? "  PASS  " : "  FAIL  " ) . $why . "\n"; if ( ! $ok ) { $GLOBALS['fails']++; } }

echo "update_value(): protects the stored contract\n";
$r = $f->update_value( array( 'id' => '', 'top' => '10', 'left' => '10' ), 1, array() );
ck( false === $r, 'cleared field returns false, because 23 of 25 getImageFocal() helpers rely on a falsy value (contract #7)' );

$r = $f->update_value( array( 'id' => '42', 'top' => '', 'left' => '' ), 1, array() );
ck( 50 === $r['top'] && 50 === $r['left'], 'both coords empty falls back to 50/50, because that is the pre-existing centre default (contract #5)' );

$r = $f->update_value( array( 'id' => '42', 'top' => '40', 'left' => '0' ), 1, array() );
ck( '0' === $r['left'] && serialize( $r['left'] ) === 's:1:"0";', 'left="0" survives as the STRING "0", because "0.00" would flip 23 helpers from emitting nothing to emitting object-position (contract #6)' );
ck( '40' === $r['top'], 'a sibling non-zero axis is untouched when the other axis is 0 (D3)' );

$r = $f->update_value( array( 'id' => '42', 'top' => '0', 'left' => '0' ), 1, array() );
ck( '0' === $r['top'] && '0' === $r['left'], 'exact top-left (0,0) is now reachable, where the old empty() check silently rewrote it to 50/50 (D3)' );

$r = $f->update_value( array( 'id' => '42', 'top' => '12.5', 'left' => '99.99' ), 1, array() );
ck( '12.5' === $r['top'] && '99.99' === $r['left'], 'in-range decimals pass through byte-identical, so existing rendering cannot shift (contract #3)' );

$r = $f->update_value( array( 'id' => '42', 'top' => '150', 'left' => '-20' ), 1, array() );
ck( 100 === $r['top'] && 0 === $r['left'], 'out-of-range input is clamped to 0..100, because the value is interpolated raw into an object-position declaration (contract #3)' );

$r = $f->update_value( array( 'id' => '42', 'top' => 'abc', 'left' => '10' ), 1, array() );
ck( 50 === $r['top'] && '10' === $r['left'], 'a non-numeric axis falls back to 50 per-axis rather than discarding the good axis' );

echo "\nvalidate_value(): D1: optional fields must stay saveable for every required type ACF can hand us\n";
foreach ( array( 'bool false' => false, 'int 0' => 0, 'string 0' => '0', 'null' => null ) as $label => $req ) {
	$v = $f->validate_value( true, array( 'id' => '', 'top' => '', 'left' => '' ), array( 'required' => $req ), 'x' );
	ck( true === $v, "optional field (required = $label) + empty image saves, because ReusableFields callers pass booleans and raw registrations omit it entirely" );
}
foreach ( array( 'bool true' => true, 'int 1' => 1, 'string 1' => '1' ) as $label => $req ) {
	$v = $f->validate_value( true, array( 'id' => '', 'top' => '', 'left' => '' ), array( 'required' => $req ), 'x' );
	ck( false === $v, "required field (required = $label) + empty image is rejected, so ACF renders its standard '%s value is required' message" );
}
$v = $f->validate_value( true, array( 'id' => '42', 'top' => '1', 'left' => '1' ), array( 'required' => 1 ), 'x' );
ck( true === $v, 'a populated required field validates' );
$v = $f->validate_value( true, array( 'id' => 'not-a-number' ), array( 'required' => 0 ), 'x' );
ck( is_string( $v ), 'a non-numeric id is rejected with a message, not a bare false' );
$v = $f->validate_value( true, array( 'id' => '999' ), array( 'required' => 0, 'min_size' => '5' ), 'x' );
ck( true === $v, 'an unreadable/offloaded file does NOT produce a spurious file-size failure, because get_attached_file() can return a path that does not exist on disk (D4)' );
$v = $f->validate_value( true, array( 'id' => '999' ), array( 'required' => 0, 'min_width' => '100' ), 'x' );
ck( true === $v, 'a deleted attachment does NOT produce a spurious width failure, because wp_get_attachment_image_src() returns false (D4)' );

echo "\nrender_field(): media uploader availability\n";
$base = array( 'name' => 'acf[field_abc]', 'preview_size' => 'large', 'library' => 'all', 'mime_types' => '', 'required' => 0 );
$GLOBALS['UPLOADER_ENQUEUED'] = false;
ob_start();
$f->render_field( array_merge( $base, array( 'value' => array( 'id' => 42, 'top' => '10', 'left' => '10' ) ) ) );
ob_end_clean();
ck( true === ( $GLOBALS['UPLOADER_ENQUEUED'] ?? false ), 'render_field() enqueues the WP media uploader, because acf.newMediaPopup needs wp.media and an options page defaults to uploader => false: without this the Add Image button silently does nothing' );

$GLOBALS['UPLOADER_ENQUEUED'] = false;
ob_start();
$f->render_field( array_merge( $base, array( 'value' => array() ) ) );
$html = ob_get_clean();
ck( true === ( $GLOBALS['UPLOADER_ENQUEUED'] ?? false ), 'the uploader is enqueued even when the field is empty, which is exactly when the user needs to pick an image' );
ck( false === strpos( $html, 'active' ), 'an empty field renders without the active/has-value classes, so ACF shows the Add Image prompt' );
ck( false !== strpos( $html, 'name="acf[field_abc][id]"' ), 'square brackets in the field name survive esc_attr(), because $_POST parsing depends on them' );

echo "\nupdate_value(): non-finite and malformed input cannot reach an object-position declaration\n";
$r = $f->update_value( array( 'id' => '42', 'top' => fdiv( 0, 0 ), 'left' => '50' ), 1, array() );
ck( 50 === $r['top'], 'NAN falls back to 50, because is_numeric(NAN) is true and NAN<0/NAN>100 are both false, so it would otherwise be stored verbatim and emit object-position: NAN%' );
$r = $f->update_value( array( 'id' => '42', 'top' => INF, 'left' => -INF ), 1, array() );
ck( 50 === $r['top'] && 50 === $r['left'], 'INF/-INF fall back to 50 rather than clamping to 100/0, so no non-finite value survives' );

echo "\nvalidate_value(): a malformed field SETTING must not make content unsaveable\n";
$v = $f->validate_value( true, array( 'id' => '42' ), array( 'required' => 0, 'max_size' => 'abc' ), 'x' );
ck( true === $v, 'a non-numeric max_size is ignored instead of casting to 0 and rejecting every image, which would make the field permanently unsaveable' );
$v = $f->validate_value( true, array( 'id' => '42' ), array( 'required' => 0, 'min_width' => '' ), 'x' );
ck( true === $v, 'an empty dimension setting is ignored' );

echo "\nrender_field(): uploader guard matches ACF's own image field\n";
$GLOBALS['UPLOADER_SETTING'] = 'wp';
$GLOBALS['UPLOADER_ENQUEUED'] = false;
ob_start(); $f->render_field( array_merge( $base, array( 'value' => array() ) ) ); ob_end_clean();
ck( true === $GLOBALS['UPLOADER_ENQUEUED'], 'the uploader is enqueued when ACF is using the wp uploader' );

$GLOBALS['UPLOADER_SETTING'] = 'basic';
$GLOBALS['UPLOADER_ENQUEUED'] = false;
ob_start(); $f->render_field( array_merge( $base, array( 'value' => array() ) ) ); ob_end_clean();
ck( false === $GLOBALS['UPLOADER_ENQUEUED'], 'the uploader is NOT enqueued when ACF forces the basic uploader (which it does for users lacking upload_files), so those users are not served a hidden wp_editor they can never use' );
$GLOBALS['UPLOADER_SETTING'] = 'wp';

echo "\nrender_field_settings() / render_field_validation_settings(): tab placement\n";
$GLOBALS['RENDERED_SETTINGS'] = array();
$f->render_field_settings( array() );
$general = $GLOBALS['RENDERED_SETTINGS'];
ck( array( 'preview_size', 'library', 'mime_types' ) === $general,
    'render_field_settings() emits exactly preview_size/library/mime_types, so the General tab is not cluttered with size restrictions' );

ck( method_exists( $f, 'render_field_validation_settings' ),
    'render_field_validation_settings() exists, because ACF only auto-wires the Validation tab to a method with exactly this name (class-acf-field.php:99-101, guarded by is_callable so a missing method is silently skipped, not fatal)' );

$GLOBALS['RENDERED_SETTINGS'] = array();
$f->render_field_validation_settings( array() );
$validation = $GLOBALS['RENDERED_SETTINGS'];
ck( array( 'min_width', 'min_height', 'min_size', 'max_width', 'max_height', 'max_size' ) === $validation,
    'render_field_validation_settings() emits exactly the six size-restriction settings, matching where ACF\'s own image and file fields put the same settings' );

echo "\nrender_field(): an attachment record can exist while its file is missing from disk\n";
ob_start();
$f->render_field( array_merge( $base, array( 'value' => array( 'id' => 500, 'top' => '30', 'left' => '30' ) ) ) );
$html = ob_get_clean();
ck( false !== strpos( $html, 'no-image' ) && false === strpos( $html, 'has-image' ),
    'renders as no-image, not has-image, when wp_attachment_is_image()/wp_get_attachment_image_src() say yes but the file is not on disk, otherwise the "Add Image" button stays permanently hidden behind CSS with no way back in' );
ck( false === strpos( $html, 'active has-value' ),
    'the outer container does not get active/has-value either, for the same reason' );
ck( false !== strpos( $html, 'value="500"' ),
    'the stored attachment id is still preserved in the hidden input: a missing file does not destroy the underlying data, only how it renders right now' );
ck( false !== strpos( $html, 'src=""' ),
    'the image src is left empty rather than pointing at a 404' );

echo "\n" . $fails . " failure(s)\n";
exit( $fails ? 1 : 0 );

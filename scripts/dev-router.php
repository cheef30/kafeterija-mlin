<?php
// Samo za lokalni rad (npm run dev → php -S): radi isto što i .htaccess na hostingu.
$p = (string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$koren = $_SERVER['DOCUMENT_ROOT'];
if (preg_match('~^/(app|podaci)(/|$)~', $p) || preg_match('~/\.(user\.ini|ht)~', $p)) {
    http_response_code(403);
    exit('403');
}
$f = $koren . $p;
if ($p !== '/' && is_file($f)) return false; // statički fajl ili admin/api.php
if ($p !== '/' && is_dir($f) && is_file(rtrim($f, '/') . '/index.html')) {
    if (!str_ends_with($p, '/')) {
        header("Location: $p/", true, 301);
        exit;
    }
    header('Content-Type: text/html; charset=utf-8');
    readfile(rtrim($f, '/') . '/index.html');
    exit;
}
require $koren . '/index.php';

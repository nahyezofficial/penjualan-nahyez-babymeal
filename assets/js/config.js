/* Konfigurasi publik Nahyez SalesHub.
 * Pertahankan API_BASE_URL agar assets/js/api.js dapat menginisialisasi NahyezAPI.
 * APP_VERSION hanya metadata versi frontend.
 */
window.NAHYEZ_CONFIG = Object.assign({}, window.NAHYEZ_CONFIG || {}, {
  API_BASE_URL: "https://nahyez-penjualan-api.nahyez-babymeal.workers.dev",
  APP_VERSION: "3.0.5 RC4.5.9.12"
});

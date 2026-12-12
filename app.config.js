// Adds the Android-only Google Maps key from .env (kept out of the public repo).
// Also the TikTok App Events SDK values (iPhone): the App Secret comes from
// .env / EAS (James enters it himself), the TikTok App ID from .env too.
// Everything else comes from app.json unchanged.
module.exports = ({ config }) => {
  const key = process.env.GOOGLE_MAPS_ANDROID_KEY;
  if (key) {
    config.android = config.android || {};
    config.android.config = { ...(config.android.config || {}), googleMaps: { apiKey: key } };
  }
  config.extra = {
    ...(config.extra || {}),
    tiktok: {
      appSecret: process.env.TIKTOK_APP_SECRET || null,
      tiktokAppId: process.env.TIKTOK_APP_ID || "7716628245067677703",
      appStoreId: "6781531385",
      // true = TikTok's SDK writes the SKAdNetwork conversion values. Pending
      // decision: Meta's SDK may write them too, and only one should.
      skan: process.env.TIKTOK_SKAN === "true",
    },
  };
  return config;
};

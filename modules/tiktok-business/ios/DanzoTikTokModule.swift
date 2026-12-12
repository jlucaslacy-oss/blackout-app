import ExpoModulesCore
import TikTokBusinessSDK

// TikTok App Events SDK (https://github.com/tiktok/tiktok-business-ios-sdk),
// so TikTok App Promotion campaigns can optimize for installs (James, Dec 7).
// No tracking prompt and no IDFA: the SDK never asks for ATT by itself, and we
// never call requestTrackingAuthorization. TikTok measures with SKAdNetwork.
public class DanzoTikTokModule: Module {
  private var started = false

  public func definition() -> ModuleDefinition {
    Name("DanzoTikTok")

    // accessToken = the App Secret from TikTok Events Manager, appId = the App
    // Store ID, tiktokAppId = the TikTok App ID. Install and launch are tracked
    // automatically once this runs.
    AsyncFunction("start") { (accessToken: String, appId: String, tiktokAppId: String, skan: Bool) -> Bool in
      if self.started { return true }
      guard let config = TikTokConfig(accessToken: accessToken, appId: appId, tiktokAppId: tiktokAppId) else {
        return false
      }
      // Purchases aren't sent yet (Danzo+ goes through expo-iap)
      config.disablePaymentTracking()
      // Only one SDK should write SKAN conversion values (Meta's SDK may too)
      if !skan { config.disableSKAdNetworkSupport() }
      self.started = true
      TikTokBusiness.initializeSdk(config)
      return true
    }.runOnQueue(.main)

    // New account created (same moment as Meta's CompletedRegistration)
    Function("trackRegistration") { (method: String) in
      guard self.started else { return }
      let event = TikTokBaseEvent(eventName: "Registration")
      _ = event.addProperty(withKey: "registration_method", value: method)
      TikTokBusiness.trackTTEvent(event)
    }
  }
}

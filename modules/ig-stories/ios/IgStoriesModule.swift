import ExpoModulesCore
import UIKit

// Instagram Stories sharing (https://developers.facebook.com/docs/instagram-platform/sharing-to-stories):
// the image goes on the pasteboard under Instagram's key, then the
// instagram-stories:// URL opens the Stories editor with it as the background.
public class IgStoriesModule: Module {
  public func definition() -> ModuleDefinition {
    Name("IgStories")

    // true when Instagram is installed and can take a Story
    AsyncFunction("isAvailable") { () -> Bool in
      guard let url = URL(string: "instagram-stories://share") else { return false }
      return UIApplication.shared.canOpenURL(url)
    }.runOnQueue(.main)

    // Opens Instagram with the PNG as the Story background. The link also goes
    // on the pasteboard as text, so it can be pasted into the link sticker.
    AsyncFunction("share") { (fileUri: String, appId: String, link: String) -> Bool in
      guard let url = URL(string: "instagram-stories://share?source_application=\(appId)"),
            UIApplication.shared.canOpenURL(url) else { return false }
      let path = URL(string: fileUri)?.isFileURL == true ? URL(string: fileUri)!.path : fileUri
      guard let data = FileManager.default.contents(atPath: path) else { return false }
      var item: [String: Any] = ["com.instagram.sharedSticker.backgroundImage": data]
      if !link.isEmpty { item["public.utf8-plain-text"] = link }
      UIPasteboard.general.setItems([item], options: [.expirationDate: Date().addingTimeInterval(300)])
      UIApplication.shared.open(url, options: [:], completionHandler: nil)
      return true
    }.runOnQueue(.main)

    Function("copyText") { (text: String) in
      DispatchQueue.main.async { UIPasteboard.general.string = text }
    }
  }
}

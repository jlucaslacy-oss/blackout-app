import ExpoModulesCore
import UIKit
import Vision

// Profile photo step (1.0.29): does the picked photo show a face? Runs Apple's
// Vision face detector on the phone; the photo is never sent anywhere for this.
// Returns one entry per face: its size as a share of the photo (0-1).
public class FaceCheckModule: Module {
  public func definition() -> ModuleDefinition {
    Name("FaceCheck")

    AsyncFunction("faces") { (uri: String, promise: Promise) in
      let path = URL(string: uri)?.isFileURL == true ? URL(string: uri)!.path : uri
      guard let image = UIImage(contentsOfFile: path), let cg = image.cgImage else {
        promise.reject("E_IMAGE", "Could not read the photo")
        return
      }
      let request = VNDetectFaceRectanglesRequest { req, err in
        if let err = err {
          promise.reject("E_VISION", err.localizedDescription)
          return
        }
        let faces = (req.results as? [VNFaceObservation]) ?? []
        promise.resolve(faces.map { f in
          ["w": Double(f.boundingBox.width), "h": Double(f.boundingBox.height), "confidence": Double(f.confidence)]
        })
      }
      let handler = VNImageRequestHandler(cgImage: cg, orientation: FaceCheckModule.orientation(image.imageOrientation), options: [:])
      DispatchQueue.global(qos: .userInitiated).async {
        do {
          try handler.perform([request])
        } catch {
          promise.reject("E_VISION", error.localizedDescription)
        }
      }
    }
  }

  static func orientation(_ o: UIImage.Orientation) -> CGImagePropertyOrientation {
    switch o {
    case .up: return .up
    case .down: return .down
    case .left: return .left
    case .right: return .right
    case .upMirrored: return .upMirrored
    case .downMirrored: return .downMirrored
    case .leftMirrored: return .leftMirrored
    case .rightMirrored: return .rightMirrored
    @unknown default: return .up
    }
  }
}

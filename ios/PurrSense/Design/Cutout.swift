import CoreImage
import SwiftUI
import UIKit
import Vision

/// Lifts the cat off its background, on this phone, so a photo can stand on a pastel like the drawings do.
enum Cutout {
    private static let stands = NSCache<UIImage, NSNumber>()

    /// Bottom centre, or against the side its photo cut it off at (a quarter or more of that side is cat).
    static func stand(_ image: UIImage) -> Alignment {
        let code: Int
        if let known = stands.object(forKey: image) { code = known.intValue } else {
            code = side(image)
            stands.setObject(NSNumber(value: code), forKey: image)
        }
        return code < 0 ? .bottomLeading : code > 0 ? .bottomTrailing : .bottom
    }

    private static func side(_ image: UIImage) -> Int {
        guard let cg = image.cgImage else { return 0 }
        let n = 48 // a small copy is enough to see which edges are cat
        var px = [UInt8](repeating: 0, count: n * n * 4)
        guard let ctx = CGContext(data: &px, width: n, height: n, bitsPerComponent: 8, bytesPerRow: n * 4,
                                  space: CGColorSpaceCreateDeviceRGB(),
                                  bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return 0 }
        ctx.draw(cg, in: CGRect(x: 0, y: 0, width: n, height: n))
        func cat(_ column: Int) -> Int { (0..<n).count { px[($0 * n + column) * 4 + 3] > 128 } }
        let left = cat(0), right = cat(n - 1)
        guard max(left, right) >= n / 4 else { return 0 }
        return left > right ? -1 : 1
    }

    /// The part of the photo with the cat in it, found on this phone; the whole photo if there is none.
    static func frame(_ image: UIImage) async -> UIImage {
        await Task.detached(priority: .userInitiated) {
            (try? await CatVision.detectCat(in: image).crop) ?? image
        }.value
    }

    /// nil when nothing stands out: the whole photo is shown instead.
    static func lift(_ image: UIImage) async -> UIImage? {
        await Task.detached(priority: .userInitiated) { () -> UIImage? in
            guard let cg = image.scaled(maxSide: 1024).cgImage else { return nil }
            let request = VNGenerateForegroundInstanceMaskRequest()
            CatVision.useSimulatorCPU(request)
            let handler = VNImageRequestHandler(cgImage: cg)
            guard (try? handler.perform([request])) != nil, let found = request.results?.first,
                  !found.allInstances.isEmpty,
                  let buffer = try? found.generateMaskedImage(ofInstances: found.allInstances, from: handler,
                                                              croppedToInstancesExtent: true) else { return nil }
            let lifted = CIImage(cvPixelBuffer: buffer)
            return CIContext().createCGImage(lifted, from: lifted.extent).map { UIImage(cgImage: $0) }
        }.value
    }
}

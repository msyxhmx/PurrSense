import UIKit

/// One photo can mislead: the same one has scored 2 and 4 on two runs. "Possible pain" needs two
/// different photos that both reach the threshold.
enum PhotoCheck: String {
    case single, agree, disagree

    /// Saved with the reading as one of its steps, so it needs no new field in the database.
    static let agreeStep = "Two photos agree"
    static let disagreeStep = "Two photos disagree"
    var step: String? {
        switch self {
        case .single: nil
        case .agree: Self.agreeStep
        case .disagree: Self.disagreeStep
        }
    }
    init(steps: [String]) {
        self = steps.contains(Self.agreeStep) ? .agree : steps.contains(Self.disagreeStep) ? .disagree : .single
    }
    static func compare(first: Int, second: Int, threshold: Int) -> PhotoCheck {
        first >= threshold && second >= threshold ? .agree : .disagree
    }
}

/// Tells a new photo from the same one picked twice, also after resizing or re-saving.
enum PhotoPrint {
    static func of(_ image: UIImage) -> UInt64? {
        guard let cg = image.normalized().cgImage else { return nil }
        let w = 9, h = 8
        var px = [UInt8](repeating: 0, count: w * h)
        guard let c = CGContext(data: &px, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w,
                                space: CGColorSpaceCreateDeviceGray(), bitmapInfo: 0) else { return nil }
        c.interpolationQuality = .high
        c.draw(cg, in: CGRect(x: 0, y: 0, width: w, height: h))
        var bits: UInt64 = 0
        for y in 0..<h { for x in 0..<(w - 1) { bits = bits << 1 | (px[y * w + x] < px[y * w + x + 1] ? 1 : 0) } }
        return bits
    }
    static func same(_ a: UInt64?, _ b: UInt64?) -> Bool {
        guard let a, let b else { return false }
        return (a ^ b).nonzeroBitCount <= 6
    }
}

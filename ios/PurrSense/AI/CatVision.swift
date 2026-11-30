import UIKit
import Vision

/// On-device pre-check with Apple Vision (no network, no model download).
///
/// Apple's on-device Foundation Model is text-only, so on iOS the image itself has to be read in the
/// cloud. Vision runs first so that: (1) photos without a cat never leave the phone, and
/// (2) only a crop around the cat is uploaded, not the whole scene (people, home interior).
enum CatVision {

    struct Result {
        let isCat: Bool
        let crop: UIImage
        let confidence: Float
    }

    /// Apple's check misses a cat that fills the photo or sits close to its edges. When it finds none, it
    /// is asked again with a plain margin round the photo. On 16 photos of one kitten that found the 3 it
    /// had missed, and nothing in 14 photos without a cat. Not tried on dogs or other animals.
    static func detectCat(in image: UIImage) async throws -> Result {
        guard let cg = image.normalized().cgImage else { return Result(isCat: false, crop: image, confidence: 0) }
        for margin in [0, 0.25, 0.5, 1] as [CGFloat] {
            guard let photo = margin == 0 ? cg : padded(cg, by: margin) else { continue }
            let request = VNRecognizeAnimalsRequest()
            useSimulatorCPU(request)
            try VNImageRequestHandler(cgImage: photo, options: [:]).perform([request])
            let cats = (request.results ?? []).compactMap { obs -> (VNRecognizedObjectObservation, Float)? in
                guard let label = obs.labels.first(where: { $0.identifier == VNAnimalIdentifier.cat.rawValue }) else { return nil }
                return (obs, label.confidence)
            }
            guard let (best, conf) = cats.max(by: { $0.1 < $1.1 }), conf > 0.3 else { continue }
            // Back from the padded photo to the real one.
            let k = 1 + 2 * margin
            let box = best.boundingBox
            let real = CGRect(x: box.minX * k - margin, y: box.minY * k - margin, width: box.width * k, height: box.height * k)
                .intersection(CGRect(x: 0, y: 0, width: 1, height: 1))
            guard !real.isEmpty else { continue }
            return Result(isCat: true, crop: crop(cg, to: real) ?? image, confidence: conf)
        }
        return Result(isCat: false, crop: image, confidence: 0)
    }

    /// The photo, made smaller, in the middle of a grey margin.
    private static func padded(_ cg: CGImage, by margin: CGFloat) -> CGImage? {
        let scale = min(1, 1024 / CGFloat(max(cg.width, cg.height)))
        let w = CGFloat(cg.width) * scale, h = CGFloat(cg.height) * scale
        guard let c = CGContext(data: nil, width: Int(w * (1 + 2 * margin)), height: Int(h * (1 + 2 * margin)), bitsPerComponent: 8,
                                bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(),
                                bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return nil }
        c.setFillColor(CGColor(gray: 0.5, alpha: 1))
        c.fill(CGRect(x: 0, y: 0, width: c.width, height: c.height))
        c.draw(cg, in: CGRect(x: w * margin, y: h * margin, width: w, height: h))
        return c.makeImage()
    }

    /// On-device image embedding (Apple Vision feature print) used to recognise which registered cat
    /// is in the photo. Interim: a general-purpose embedding, not one trained to tell individual cats
    /// apart, and its accuracy on look-alike cats has not been measured. The research
    /// (docs/RESEARCH_HANDOFF.md) recommends DINOv2-Small + ArcFace trained on cat faces (85-89%).
    /// Only this vector is stored, never the photo.
    static func featurePrint(of image: UIImage) throws -> [Float] {
        guard let cg = image.normalized().cgImage else { return [] }
        let request = VNGenerateImageFeaturePrintRequest()
        useSimulatorCPU(request)
        try VNImageRequestHandler(cgImage: cg, options: [:]).perform([request])
        guard let obs = request.results?.first, obs.elementType == .float else { return [] }
        return obs.data.withUnsafeBytes { Array($0.bindMemory(to: Float.self).prefix(obs.elementCount)) }
    }

    /// The iOS Simulator has no Neural Engine, and Vision fails there with "Could not create inference
    /// context" unless it is told to use the CPU. A phone is not affected.
    static func useSimulatorCPU(_ request: VNRequest) {
        #if targetEnvironment(simulator)
        guard let stages = try? request.supportedComputeStageDevices else { return }
        for (stage, devices) in stages {
            let cpu = devices.first { if case .cpu = $0 { true } else { false } }
            request.setComputeDevice(cpu, for: stage)
        }
        #endif
    }

    /// Cosine similarity in [-1, 1]; 0 when the vectors can't be compared.
    static func cosine(_ a: [Float], _ b: [Float]) -> Double {
        guard !a.isEmpty, a.count == b.count else { return 0 }
        var dot = 0.0, na = 0.0, nb = 0.0
        for i in a.indices {
            dot += Double(a[i] * b[i]); na += Double(a[i] * a[i]); nb += Double(b[i] * b[i])
        }
        return na == 0 || nb == 0 ? 0 : dot / (na.squareRoot() * nb.squareRoot())
    }

    /// Vision bounding boxes are normalized with origin bottom-left; add 15% padding.
    private static func crop(_ cg: CGImage, to box: CGRect) -> UIImage? {
        let w = CGFloat(cg.width), h = CGFloat(cg.height)
        var r = CGRect(x: box.minX * w, y: (1 - box.maxY) * h, width: box.width * w, height: box.height * h)
        r = r.insetBy(dx: -r.width * 0.15, dy: -r.height * 0.15).intersection(CGRect(x: 0, y: 0, width: w, height: h))
        return cg.cropping(to: r).map { UIImage(cgImage: $0) }
    }
}

extension UIImage {
    /// Bake EXIF orientation into pixels so Vision and cropping agree.
    func normalized() -> UIImage {
        guard imageOrientation != .up else { return self }
        let format = UIGraphicsImageRendererFormat()
        format.scale = scale
        return UIGraphicsImageRenderer(size: size, format: format).image { _ in draw(in: CGRect(origin: .zero, size: size)) }
    }

    func scaled(maxSide: CGFloat) -> UIImage {
        let longest = max(size.width, size.height)
        guard longest > maxSide else { return self }
        let s = maxSide / longest
        let newSize = CGSize(width: size.width * s, height: size.height * s)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1 // pixels == points, so the model gets exactly maxSide px
        return UIGraphicsImageRenderer(size: newSize, format: format).image { _ in draw(in: CGRect(origin: .zero, size: newSize)) }
    }
}

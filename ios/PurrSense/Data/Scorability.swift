import UIKit
import Vision

/// Why a photo gets no pain score. The Feline Grimace Scale is only for an awake cat that faces the
/// camera and is not grooming, eating or vocalising (felinegrimacescale.com; Evangelista et al. 2019),
/// and a part that can't be seen is "not possible to score". A number here would be made up, high or low.
enum NotScored: String, Codable, CaseIterable {
    case faceHidden, turned, asleep, busy, covered, blurred

    var title: String {
        switch self {
        case .faceHidden: "Face not visible"
        case .turned: "Face turned or tilted"
        case .asleep: "Looks asleep"
        case .busy: "Grooming or eating"
        case .covered: "Face partly covered"
        case .blurred: "Too blurred"
        }
    }
    var advice: String {
        switch self {
        case .faceHidden, .turned: "Take one from the front, with both eyes in view."
        // A cat in pain can lie with its eyes shut, so this never says the cat is fine.
        case .asleep: "Scan again when your cat wakes up. If your cat is hard to wake or not itself, call your vet."
        case .busy: "Wait until your cat has finished."
        case .covered: "Take one with nothing in front of the face."
        case .blurred: "Wait until your cat is still, in good light."
        }
    }
    var icon: String {
        switch self {
        case .faceHidden: "eye.slash"
        case .turned: "rotate.right"
        case .asleep: "moon.zzz"
        case .busy: "hourglass"
        case .covered: "square.grid.3x3"
        case .blurred: "camera.metering.unknown"
        }
    }
}

/// The on-device half: are both eyes and the nose in view, and is the face upright? It runs before
/// anything is sent, so a photo with no usable face never leaves the phone.
enum FaceCheck {
    /// nil: nothing against scoring, or the points were not found and the next step decides.
    /// The limits come from 16 photos of one kitten, so they are a starting point, not a calibration.
    static func run(_ image: UIImage) async -> NotScored? {
        await Task.detached(priority: .userInitiated) { () -> NotScored? in
            let framed = (try? await CatVision.detectCat(in: image).crop) ?? image
            guard let cg = framed.normalized().cgImage else { return nil }
            let request = VNDetectAnimalBodyPoseRequest()
            CatVision.useSimulatorCPU(request)
            guard (try? VNImageRequestHandler(cgImage: cg).perform([request])) != nil,
                  let pose = request.results?.max(by: { $0.confidence < $1.confidence }),
                  let left = try? pose.recognizedPoint(.leftEye), let right = try? pose.recognizedPoint(.rightEye),
                  let nose = try? pose.recognizedPoint(.nose) else { return nil }
            let w = Double(cg.width), h = Double(cg.height)
            func gap(_ a: VNRecognizedPoint, _ b: VNRecognizedPoint) -> Double { hypot((a.x - b.x) * w, (a.y - b.y) * h) }
            // An eye that is guessed at: the back or side of the head.
            if min(left.confidence, right.confidence, nose.confidence) < 0.75 { return .faceHidden }
            let sides = [gap(left, nose), gap(right, nose)]
            if (sides.min() ?? 0) / max(sides.max() ?? 1, 1) < 0.5 { return .turned }
            let roll = atan2(abs(left.y - right.y) * h, abs(left.x - right.x) * w) * 180 / .pi
            return roll > 40 ? .turned : nil
        }.value
    }
}

extension QuickRead {
    /// The signs without remarks about the photo itself ("hand covering part of face").
    var catSigns: [String] {
        signs.filter { s in !["hand", "cover", "cage", "bars", "blur"].contains { s.lowercased().contains($0) } }
    }

    /// The second half: what the model says it saw. Code decides, not the model.
    var notScored: NotScored? {
        if !faceVisible { return .faceHidden }
        switch state {
        case "asleep": return .asleep
        case "grooming", "eating": return .busy
        default: break
        }
        if blurred { return .blurred }
        if covered { return .covered }
        return nil
    }
}

/// Readings on this phone that should not count, with the reason. Saved readings are never edited.
enum NotScoredStore {
    private static let key = "notScoredReadings"
    static func reason(_ id: String) -> NotScored? {
        (UserDefaults.standard.dictionary(forKey: key)?[id] as? String).flatMap(NotScored.init)
    }
    static func set(_ reason: NotScored?, for id: String) {
        var all = UserDefaults.standard.dictionary(forKey: key) ?? [:]
        all[id] = reason?.rawValue
        UserDefaults.standard.set(all, forKey: key)
    }
}

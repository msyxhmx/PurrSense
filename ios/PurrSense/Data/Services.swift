import Foundation
import UIKit

/// What the screens need from the AI layer. `CatBrain` is the real one; `SampleBrain` stands in when
/// there is no Firebase config.
protocol BrainService {
    var onDeviceStatus: String { get }
    func quickRead(_ photo: UIImage, trace: inout [TraceStep]) async throws -> QuickRead?
    func identify(embedding: [Float], observed: String, cats: [Cat], trace: inout [TraceStep]) async throws -> Cat?
    func careNote(name: String, read: QuickRead, trace: inout [TraceStep]) async throws -> String
    func needsDeepCheck(_ read: QuickRead) -> Bool
    func deepCheck(_ photo: UIImage, trace: inout [TraceStep]) async throws -> DeepCheck?
    func trend(name: String, lines: [String]) async throws -> (String, Brain)
}

/// What the screens need from storage. `Repository` is the real one (Firestore).
protocol DataStore {
    func ensureSignedIn() async throws -> String
    func listCats(uid: String) async throws -> [Cat]
    func addCat(uid: String, name: String, appearance: String, embedding: [Float]) -> Cat
    /// The new reading's id, which its photo is kept under on this phone.
    @discardableResult
    func saveReading(uid: String, catId: String, analysis: Analysis) -> String
    func recentReadings(uid: String, catId: String, limit: Int) async throws -> [Reading]
}

extension CatBrain: BrainService {}
extension Repository: DataStore {}

enum AppMode {
    /// Without GoogleService-Info.plist, Firebase cannot start, so the app runs on sample data and says so.
    /// `-sample` as a launch argument does the same with Firebase present.
    /// Settings' "Try sample data" also turns it on, until the app is opened again.
    static var isSample: Bool = Bundle.main.path(forResource: "GoogleService-Info", ofType: "plist") == nil
        || ProcessInfo.processInfo.arguments.contains("-sample")
}

/// The limits in firebase/firestore.rules. A longer value is refused by the server after the app has
/// already shown the cat, so it would vanish at the next start: the form never lets one through.
enum Limits {
    static let name = 50
    static let appearance = 500
    /// The catId that readings of unmatched cats are saved under.
    static let unknownCat = "unknown"
}

/// Cat photos, stored on this phone only: never in the cloud, and not in Firestore.
enum PhotoStore {
    private static let cache = NSCache<NSString, UIImage>()
    private static var folder: URL {
        URL.applicationSupportDirectory.appending(path: "cat-photos", directoryHint: .isDirectory)
    }

    static func photo(for catId: String) -> UIImage? {
        load("\(catId).jpg") ?? (AppMode.isSample ? Sample.photo(catId) : nil)
    }
    /// The same photo with its background lifted off, when that worked.
    static func cutout(for catId: String) -> UIImage? {
        load("\(catId)-cutout.png") ?? (AppMode.isSample ? Sample.cutout(catId) : nil)
    }

    /// The photo a reading was made from.
    static func photo(ofReading id: String) -> UIImage? { load("reading-\(id).jpg") }
    static func save(_ image: UIImage, forReading id: String) {
        let small = image.scaled(maxSide: 1024)
        keep(small, "reading-\(id).jpg", small.jpegData(compressionQuality: 0.8))
    }

    static func save(_ image: UIImage, for catId: String) {
        let small = image.scaled(maxSide: 1024)
        keep(small, "\(catId).jpg", small.jpegData(compressionQuality: 0.8))
    }
    static func saveCutout(_ image: UIImage, for catId: String) {
        keep(image, "\(catId)-cutout.png", image.pngData())
    }

    private static func load(_ name: String) -> UIImage? {
        if let hit = cache.object(forKey: name as NSString) { return hit }
        guard let image = UIImage(contentsOfFile: folder.appending(path: name).path) else { return nil }
        cache.setObject(image, forKey: name as NSString)
        return image
    }
    private static func keep(_ image: UIImage, _ name: String, _ data: Data?) {
        cache.setObject(image, forKey: name as NSString)
        guard !AppMode.isSample else { return } // sample cats are gone at the next start
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try? data?.write(to: folder.appending(path: name), options: [.atomic, .completeFileProtection])
    }
}

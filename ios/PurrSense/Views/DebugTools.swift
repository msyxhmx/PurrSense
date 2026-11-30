#if DEBUG && targetEnvironment(simulator)
import UIKit
import Vision

/// Simulator-only test runs. They read photos and print what came back; nothing is saved to Firebase.
enum DebugTools {
    /// `-readFiles <folder> -repeats <n>`: one line per photo per run, in the console.
    /// `-noteTest <n>`: care notes for made-up reads, from the on-device model. Nothing is saved.
    static func noteTest(_ brain: BrainService) async {
        let n = UserDefaults.standard.integer(forKey: "noteTest")
        guard n > 0 else { return }
        for name in ["Latte", "Laila", "Kopi", "Mochi", "your cat"] {
            for (label, scores, signs) in [("calm", (0, 0, 0, 0, 0), [String]()), ("signs", (0, 0, 0, 0, 0), ["eye discharge", "nasal discharge"]), ("high", (1, 2, 1, 0, 0), ["squinting"])] {
                for _ in 0..<n {
                    var q = QuickRead(); var trace: [TraceStep] = []
                    q.cat = true; q.mood = "neutral"; q.signs = signs
                    q.fgs.ears = scores.0; q.fgs.eyes = scores.1; q.fgs.muzzle = scores.2; q.fgs.whiskers = scores.3; q.fgs.head = scores.4
                    let note = (try? await brain.careNote(name: name, read: q, trace: &trace)) ?? "ERROR"
                    print("NOTE \(name) \(label) \(trace.last?.brain.rawValue ?? "?") | \(note.replacingOccurrences(of: "\n", with: " / "))")
                }
            }
        }
        print("NOTE done")
    }

    /// `-catFiles <folder>`: the on-device cat check alone.
    static func catFiles() async {
        guard let folder = UserDefaults.standard.string(forKey: "catFiles"),
              let names = try? FileManager.default.contentsOfDirectory(atPath: folder) else { return }
        for name in names.sorted() where name.hasSuffix("g") {
            guard let image = UIImage(contentsOfFile: folder + "/" + name) else { continue }
            let t0 = Date()
            let r = try? await CatVision.detectCat(in: image)
            let part = r.map { Int(100 * $0.crop.size.width * $0.crop.size.height / (image.size.width * image.size.height)) } ?? 0
            print("CAT \(name) \(r?.isCat == true ? "cat" : "none") \(r?.confidence ?? 0) crop=\(part)% \(Int(Date().timeIntervalSince(t0) * 1000))ms")
            if r?.isCat == true, let crop = r?.crop, let out = UserDefaults.standard.string(forKey: "catOut") {
                try? crop.jpegData(compressionQuality: 0.8)?.write(to: URL(fileURLWithPath: out + "/" + name))
            }
        }
        print("CAT done")
    }

    /// `-printFiles <folder>`: how alike the photos are (0 = the same, 64 = nothing alike).
    static func printFiles() {
        guard let folder = UserDefaults.standard.string(forKey: "printFiles"),
              let names = try? FileManager.default.contentsOfDirectory(atPath: folder).sorted() else { return }
        let prints = names.compactMap { n in UIImage(contentsOfFile: folder + "/" + n).flatMap { i in PhotoPrint.of(i).map { (n, $0) } } }
        for (i, a) in prints.enumerated() { for b in prints.dropFirst(i + 1) {
            let d = (a.1 ^ b.1).nonzeroBitCount
            if d <= 14 || a.0.prefix(7) == b.0.prefix(7) { print("PRINT \(a.0) \(b.0) \(d) same=\(PhotoPrint.same(a.1, b.1))") }
        } }
        print("PRINT done \(prints.count)")
    }

    /// `-faceFiles <folder>`: the on-device face check alone, and Vision's own error if it has one.
    static func faceFiles() async {
        guard let folder = UserDefaults.standard.string(forKey: "faceFiles"),
              let names = try? FileManager.default.contentsOfDirectory(atPath: folder) else { return }
        for name in names.sorted() where name.hasSuffix(".jpeg") {
            guard let image = UIImage(contentsOfFile: folder + "/" + name), let cg = image.normalized().cgImage else { continue }
            let request = VNDetectAnimalBodyPoseRequest()
            CatVision.useSimulatorCPU(request)
            var note = "ran"
            do { try VNImageRequestHandler(cgImage: cg).perform([request]) } catch { note = "\(error)" }
            let result = await FaceCheck.run(image)
            print("FACE \(name) \(result?.rawValue ?? "ok") poses=\(request.results?.count ?? -1) \(note.prefix(160))")
        }
        print("FACE done")
    }

    static func readFiles(_ brain: BrainService) async {
        let d = UserDefaults.standard
        guard let folder = d.string(forKey: "readFiles"),
              let names = try? FileManager.default.contentsOfDirectory(atPath: folder) else { return }
        for name in names.sorted() where name.hasSuffix(".jpeg") || name.hasSuffix(".jpg") {
            guard let image = UIImage(contentsOfFile: folder + "/" + name)?.normalized() else { continue }
            for run in 1...max(d.integer(forKey: "repeats"), 1) {
                var trace: [TraceStep] = []
                do {
                    let q = try await brain.quickRead(image, trace: &trace)
                    if let q {
                        let device = await FaceCheck.run(image)
                        let g = q.fgs
                        print("READ \(name) run\(run) face=\(q.faceVisible) state=\(q.state) covered=\(q.covered) blurred=\(q.blurred) device=\(device?.rawValue ?? "ok") ears=\(g.ears) eyes=\(g.eyes) muzzle=\(g.muzzle) whiskers=\(g.whiskers) head=\(g.head) raw=\(g.total) mood=\(q.mood) conf=\(q.moodConfidence) look='\(q.appearance)' signs=\(q.signs.joined(separator: "; "))")
                    } else { print("READ \(name) run\(run) no-cat") }
                    try await Task.sleep(for: .seconds(max(d.integer(forKey: "gap"), 1)))
                } catch { try? await Task.sleep(for: .seconds(20)); print("READ \(name) run\(run) ERROR \(String(describing: error).prefix(700))") }
            }
        }
        print("READ done")

    }
}
#endif

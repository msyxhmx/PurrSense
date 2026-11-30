import SwiftUI

/// A cat's colours, guessed from its description, for the drawing that stands in until there is a photo.
struct Coat: Equatable {
    var fur: Color
    var marks: Color
    var pattern: Pattern
    enum Pattern { case plain, tabby, tuxedo, calico, points }

    static let orange = Coat(fur: Color(hex: 0xEFA863), marks: Color(hex: 0xC4702B), pattern: .tabby)

    init(fur: Color, marks: Color, pattern: Pattern) {
        self.fur = fur; self.marks = marks; self.pattern = pattern
    }

    init(appearance: String) {
        let t = appearance.lowercased()
        func has(_ words: String...) -> Bool { words.contains { t.contains($0) } }
        if has("calico", "tortie", "tortoiseshell") {
            self.init(fur: Color(hex: 0xF8EEE2), marks: Color(hex: 0xD98743), pattern: .calico)
        } else if has("siamese", "point") {
            self.init(fur: Color(hex: 0xF0E2CF), marks: Color(hex: 0x6B4A36), pattern: .points)
        } else if has("grey", "gray") && has("white") {
            self.init(fur: Color(hex: 0x8B9196), marks: Color(hex: 0xFAF5EE), pattern: .tuxedo)
        } else if has("tuxedo") || (has("black") && has("white")) {
            self.init(fur: Color(hex: 0x4A4542), marks: Color(hex: 0xFAF5EE), pattern: .tuxedo)
        } else if has("black") {
            self.init(fur: Color(hex: 0x4A4542), marks: Color(hex: 0x35312F), pattern: .plain)
        } else if has("grey", "gray", "silver", "blue coat") {
            self.init(fur: Color(hex: 0xB9BCBE), marks: Color(hex: 0x83888B), pattern: .tabby)
        } else if has("brown") {
            self.init(fur: Color(hex: 0xC9A27C), marks: Color(hex: 0x7E5A3B), pattern: .tabby)
        } else if has("orange", "ginger", "marmalade", "oyen", "red tabby") {
            self = .orange
        } else if has("white", "cream") {
            self.init(fur: Color(hex: 0xFAF3E8), marks: Color(hex: 0xE5D3BC), pattern: .plain)
        } else {
            self = .orange
        }
    }
}

/// A drawn cat whose face follows the five Feline Grimace Scale scores (each 0-2), so a reading can be
/// seen, not only read. It animates from one set of scores to another. A drawing, not a medical picture.
struct CatFace: View, Animatable {
    var ears: Double
    var eyes: Double
    var muzzle: Double
    var whiskers: Double
    var head: Double
    var coat: Coat = .orange

    init(_ g: Grimace = Grimace(), coat: Coat = .orange) {
        ears = Double(g.ears); eyes = Double(g.eyes); muzzle = Double(g.muzzle)
        whiskers = Double(g.whiskers); head = Double(g.head)
        self.coat = coat
    }

    var animatableData: AnimatablePair<AnimatablePair<Double, Double>,
                                       AnimatablePair<Double, AnimatablePair<Double, Double>>> {
        get { .init(.init(ears, eyes), .init(muzzle, .init(whiskers, head))) }
        set {
            ears = newValue.first.first; eyes = newValue.first.second
            muzzle = newValue.second.first
            whiskers = newValue.second.second.first; head = newValue.second.second.second
        }
    }

    private let ink = Color(hex: 0x2A211B)
    private func mix(_ a: Double, _ b: Double, _ score: Double) -> Double { a + (b - a) * min(max(score, 0), 2) / 2 }

    var body: some View {
        Canvas { ctx, size in
            let s = min(size.width, size.height) / 200
            ctx.translateBy(x: (size.width - 200 * s) / 2, y: size.height - 200 * s) // the shoulders sit on the bottom edge
            ctx.scaleBy(x: s, y: s)
            draw(&ctx)
        }
        .accessibilityHidden(true)
    }

    private func draw(_ c: inout GraphicsContext) {
        let outline = StrokeStyle(lineWidth: 3, lineCap: .round, lineJoin: .round)
        let drop = mix(0, 20, head)

        // Body: the shoulder line the head drops towards.
        var body = Path()
        body.move(to: CGPoint(x: 36, y: 204))
        body.addCurve(to: CGPoint(x: 164, y: 204), control1: CGPoint(x: 44, y: 140), control2: CGPoint(x: 156, y: 140))
        c.fill(body, with: .color(coat.pattern == .points ? coat.fur : coat.pattern == .calico ? coat.marks : coat.fur))
        c.stroke(body, with: .color(ink), style: outline)
        if coat.pattern == .tuxedo {
            c.fill(Path(ellipseIn: CGRect(x: 80, y: 160, width: 40, height: 60)), with: .color(coat.marks))
        }

        c.translateBy(x: 0, y: drop)

        // Ears: forward and upright at 0, flat and turned out at 2.
        for side in [-1.0, 1.0] {
            func pt(_ dx: Double, _ y: Double) -> CGPoint { CGPoint(x: 100 + side * dx, y: y) }
            let tip = pt(mix(50, 84, ears), mix(20, 62, ears))
            let outer = pt(62, 92), inner = pt(16, 62)
            var ear = Path()
            ear.move(to: outer)
            ear.addQuadCurve(to: tip, control: pt(mix(62, 80, ears), mix(52, 78, ears)))
            ear.addQuadCurve(to: inner, control: pt(mix(30, 46, ears), mix(32, 52, ears)))
            let earFill = coat.pattern == .points || (coat.pattern == .calico && side > 0) ? coat.marks : coat.fur
            c.fill(ear, with: .color(earFill))
            c.stroke(ear, with: .color(ink), style: outline)
            let mid = CGPoint(x: (outer.x + inner.x) / 2, y: (outer.y + inner.y) / 2)
            func toward(_ p: CGPoint, _ k: Double) -> CGPoint { CGPoint(x: mid.x + (p.x - mid.x) * k, y: mid.y + (p.y - mid.y) * k) }
            var pink = Path()
            pink.move(to: toward(outer, 0.5)); pink.addLine(to: toward(tip, 0.72)); pink.addLine(to: toward(inner, 0.5))
            pink.closeSubpath()
            c.fill(pink, with: .color(Color(hex: 0xE9A99A).opacity(coat.pattern == .points ? 0.5 : 0.8)))
        }

        // Head.
        var headShape = Path()
        headShape.move(to: CGPoint(x: 100, y: 58))
        headShape.addCurve(to: CGPoint(x: 168, y: 114), control1: CGPoint(x: 146, y: 58), control2: CGPoint(x: 168, y: 84))
        headShape.addCurve(to: CGPoint(x: 100, y: 164), control1: CGPoint(x: 168, y: 146), control2: CGPoint(x: 138, y: 164))
        headShape.addCurve(to: CGPoint(x: 32, y: 114), control1: CGPoint(x: 62, y: 164), control2: CGPoint(x: 32, y: 146))
        headShape.addCurve(to: CGPoint(x: 100, y: 58), control1: CGPoint(x: 32, y: 84), control2: CGPoint(x: 54, y: 58))
        c.fill(headShape, with: .color(coat.fur))
        var inside = c
        inside.clip(to: headShape)
        switch coat.pattern {
        case .tabby:
            for (x, h) in [(84.0, 20.0), (100.0, 26.0), (116.0, 20.0)] {
                var p = Path(); p.move(to: CGPoint(x: x, y: 60)); p.addLine(to: CGPoint(x: 100 + (x - 100) * 0.7, y: 60 + h))
                inside.stroke(p, with: .color(coat.marks), style: .init(lineWidth: 6, lineCap: .round))
            }
            for side in [-1.0, 1.0] {
                for y in [112.0, 126.0] {
                    var p = Path(); p.move(to: CGPoint(x: 100 + side * 70, y: y)); p.addLine(to: CGPoint(x: 100 + side * 52, y: y + 2))
                    inside.stroke(p, with: .color(coat.marks), style: .init(lineWidth: 4, lineCap: .round))
                }
            }
        case .tuxedo:
            var p = Path(); p.move(to: CGPoint(x: 100, y: 84))
            p.addQuadCurve(to: CGPoint(x: 152, y: 172), control: CGPoint(x: 116, y: 132))
            p.addLine(to: CGPoint(x: 48, y: 172))
            p.addQuadCurve(to: CGPoint(x: 100, y: 84), control: CGPoint(x: 84, y: 132))
            inside.fill(p, with: .color(coat.marks))
        case .calico:
            inside.fill(Path(ellipseIn: CGRect(x: 104, y: 44, width: 76, height: 64)), with: .color(coat.marks))
            inside.fill(Path(ellipseIn: CGRect(x: 18, y: 62, width: 48, height: 48)), with: .color(Color(hex: 0x5A504A)))
        case .points:
            inside.fill(Path(ellipseIn: CGRect(x: 66, y: 96, width: 68, height: 68)), with: .color(coat.marks.opacity(0.75)))
        case .plain: break
        }
        c.stroke(headShape, with: .color(ink), style: outline)

        // Eyes: open and round at 0, squeezed to a line at 2.
        let darkFur = coat.pattern == .tuxedo || coat == Coat(appearance: "black")
        for side in [-1.0, 1.0] {
            let cx = 100 + side * 28.0, cy = 106.0
            let h = mix(12, 2, eyes), w = 14.0
            var eye = Path()
            eye.move(to: CGPoint(x: cx - w, y: cy + side * -1))
            eye.addQuadCurve(to: CGPoint(x: cx + w, y: cy + side * 1), control: CGPoint(x: cx, y: cy - h * 1.9))
            eye.addQuadCurve(to: CGPoint(x: cx - w, y: cy + side * -1), control: CGPoint(x: cx, y: cy + h * 1.7))
            c.fill(eye, with: .color(Color(hex: 0xE9D36A)))
            c.stroke(eye, with: .color(darkFur ? Color(hex: 0x171210) : ink), style: .init(lineWidth: 3, lineCap: .round, lineJoin: .round))
            var pupil = c
            pupil.clip(to: eye)
            pupil.fill(Path(ellipseIn: CGRect(x: cx - 5, y: cy - 12, width: 10, height: 24)), with: .color(ink))
            if eyes < 1.4 {
                pupil.fill(Path(ellipseIn: CGRect(x: cx - 3, y: cy - 7, width: 4, height: 4)), with: .color(.white))
            }
        }

        // Muzzle: round and soft at 0, flat and wide at 2.
        let mw = mix(22, 30, muzzle), mh = mix(17, 10, muzzle)
        let lightMuzzle = coat.pattern == .points ? Color(hex: 0x8A6750) : Color.white.opacity(coat.pattern == .tuxedo ? 1 : 0.6)
        for side in [-1.0, 1.0] {
            c.fill(Path(ellipseIn: CGRect(x: 100 + side * mw * 0.62 - mw * 0.76, y: 138 - mh, width: mw * 1.52, height: mh * 2)),
                   with: .color(lightMuzzle))
        }
        var nose = Path()
        nose.move(to: CGPoint(x: 91, y: 122))
        nose.addQuadCurve(to: CGPoint(x: 109, y: 122), control: CGPoint(x: 100, y: 118))
        nose.addQuadCurve(to: CGPoint(x: 100, y: 132), control: CGPoint(x: 107, y: 130))
        nose.addQuadCurve(to: CGPoint(x: 91, y: 122), control: CGPoint(x: 93, y: 130))
        c.fill(nose, with: .color(Color(hex: 0xC8695A)))
        for side in [-1.0, 1.0] {
            var mouth = Path()
            mouth.move(to: CGPoint(x: 100, y: 132))
            mouth.addLine(to: CGPoint(x: 100, y: 138))
            mouth.addQuadCurve(to: CGPoint(x: 100 + side * mix(16, 22, muzzle), y: mix(140, 142, muzzle)),
                               control: CGPoint(x: 100 + side * 10, y: mix(152, 140, muzzle)))
            c.stroke(mouth, with: .color(ink), style: .init(lineWidth: 3, lineCap: .round, lineJoin: .round))
        }

        // Whiskers: loose and drooping at 0, straight and pulled forward at 2.
        let whisker = coat.pattern == .tuxedo ? Color(hex: 0x8B837B) : ink
        for side in [-1.0, 1.0] {
            for (i, dy) in [-6.0, 0.0, 6.0].enumerated() {
                let start = CGPoint(x: 100 + side * 30, y: 136 + dy * 0.7)
                let spread = [mix(-4, -6, whiskers), mix(8, 0, whiskers), mix(20, 6, whiskers)][i]
                let end = CGPoint(x: 100 + side * mix(88, 92, whiskers), y: 136 + spread + mix(8, -10, whiskers))
                let bow = mix(-12, 0, whiskers)
                var p = Path(); p.move(to: start)
                p.addQuadCurve(to: end, control: CGPoint(x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 + bow))
                c.stroke(p, with: .color(whisker), style: .init(lineWidth: 2.4, lineCap: .round))
            }
        }
    }
}

/// A lifted-off cat on the bottom edge. One that its photo cut off at a side stands against that side,
/// so the straight cut never floats in the middle.
struct CutoutImage: View {
    let image: UIImage
    var body: some View {
        Image(uiImage: image).resizable().scaledToFit()
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: Cutout.stand(image))
            .accessibilityHidden(true)
    }
}

/// A cat standing on the bottom edge of its space: its photo with the background lifted off, or the drawing.
struct CatFigure: View {
    let cat: Cat?
    /// Draws an uneasy face, as a picture of the verdict. It is not the scores of one reading.
    var tense = false
    var body: some View {
        if let cat, let cutout = PhotoStore.cutout(for: cat.id) {
            CutoutImage(image: cutout)
        } else {
            CatFace(tense ? Sample.grimace(2, 1, 1, 1, 0) : Grimace(), coat: Coat(appearance: cat?.appearance ?? ""))
        }
    }
}

/// A cat on its pastel: lifted off its photo, the whole photo, or the drawing.
struct CatPanel: View {
    let cat: Cat?
    let color: Color
    var tense = false
    var body: some View {
        Rectangle().fill(color)
            .overlay(alignment: .top) { // a tall photo keeps its top, where the face is
                if let cat, PhotoStore.cutout(for: cat.id) == nil, let photo = PhotoStore.photo(for: cat.id) {
                    Image(uiImage: photo).resizable().scaledToFill()
                } else {
                    CatFigure(cat: cat, tense: tense).padding(.top, 12)
                }
            }
            .clipped()
            .accessibilityHidden(true)
    }
}

/// The same, small and round.
struct CatPortrait: View {
    @EnvironmentObject private var model: AppModel
    let cat: Cat?
    var size: CGFloat = 52
    var tense = false

    var body: some View {
        Group {
            if let cat { CatPanel(cat: cat, color: model.color(of: cat), tense: tense) }
            else { Image(systemName: "questionmark").font(.headline).foregroundStyle(Theme.ink3)
                    .frame(maxWidth: .infinity, maxHeight: .infinity).background(Theme.sunk) }
        }
        .frame(width: size, height: size)
        .clipShape(Circle())
        .accessibilityHidden(true)
    }
}

import SwiftUI

/// The app's cartoon cat, drawn from Laila (Higgsfield, Nano Banana 2). For places that stand in for "a cat",
/// such as empty pages. Where a face has to show grimace scores, use `CatFace` instead.
struct Mascot: View {
    /// A loose file in the bundle, like the sample photos: SwiftUI's `Image(_:)` only reads asset catalogues.
    private static let art = UIImage(named: "mascot-laila.png")

    var body: some View {
        Group {
            if let art = Self.art { Image(uiImage: art).resizable().scaledToFit() }
        }
        .accessibilityHidden(true)
    }
}

#Preview { Mascot().frame(width: 208, height: 208).background(Theme.lilac) }

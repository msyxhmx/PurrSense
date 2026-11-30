import PhotosUI
import SwiftUI

/// A label that opens the photo instructions with the two ways to add a photo, for a scan or a new cat.
struct PhotoMenu<Label: View>: View {
    @EnvironmentObject var model: AppModel
    var forNewCat = false
    @ViewBuilder let label: Label
    @State private var guide = false
    @State private var camera = false
    @State private var library = false
    @State private var item: PhotosPickerItem?
    /// What to open once the guide has closed: two pages can't be up at once.
    @State private var next: (() -> Void)?

    var body: some View {
        Button { guide = true } label: { label }
            .buttonStyle(SinkStyle())
            .disabled(!model.ready)
            .sheet(isPresented: $guide, onDismiss: { next?(); next = nil }) {
                ScrollView {
                    VStack(alignment: .leading, spacing: 20) {
                        Text("Take the photo").font(.page).foregroundStyle(Theme.ink).accessibilityAddTraits(.isHeader)
                        PhotoGuide()
                        VStack(spacing: 12) {
                            if CameraPicker.available {
                                Button("Take a photo") { next = { camera = true }; guide = false }.buttonStyle(PrimaryButtonStyle())
                            }
                            Button("Choose a photo") { next = { library = true }; guide = false }.buttonStyle(QuietButtonStyle())
                        }
                    }
                    .padding(20)
                }
                .background(Theme.page)
                .presentationDetents([.large])
                .presentationDragIndicator(.visible)
                .fontDesign(.rounded)
                .preferredColorScheme(.light)
            }
            .modifier(PhotoSources(camera: $camera, library: $library, item: $item, use: use))
    }

    private func use(_ image: UIImage) { forNewCat ? model.startAddCat(image) : model.scan(image) }
}

/// How to take a photo that can be scored: four things to do, in order.
struct PhotoGuide: View {
    private let steps: [(text: String, hint: String)] = [
        ("Wait until your cat is awake", "Not eating, grooming or behind bars"),
        ("Hold your phone at eye level", "Turn the flash off"),
        ("Move in until the head fills the screen", "Keep your hand out of the way"),
        ("Tap when both eyes look at you", "Hold still"),
    ]
    var body: some View {
        VStack(spacing: 12) {
            ForEach(steps.indices, id: \.self) { i in
                HStack(spacing: 12) {
                    picture(i)
                        .frame(width: 88, height: 80)
                        .background([Theme.lilac, Theme.sage, Theme.peach, Theme.sky][i])
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                    VStack(alignment: .leading, spacing: 4) {
                        Text("\(i + 1). \(steps[i].text)").font(.headline).foregroundStyle(Theme.ink)
                            .fixedSize(horizontal: false, vertical: true)
                        Text(steps[i].hint).font(.subheadline).foregroundStyle(Theme.ink3)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    Spacer(minLength: 0)
                }
                .card(padding: 8)
                .accessibilityElement(children: .combine)
            }
        }
    }

    @ViewBuilder private func picture(_ i: Int) -> some View {
        switch i {
        case 0: CatFace().padding(.top, 8)
        case 1:
            HStack(spacing: 4) {
                Image(systemName: "iphone").font(.largeTitle).foregroundStyle(Theme.ink)
                Image(systemName: "arrow.right").font(.footnote.weight(.bold)).foregroundStyle(Theme.ink)
                CatFace().frame(width: 40, height: 40)
            }
        case 2:
            CatFace().scaleEffect(1.2).offset(y: 12)
                .overlay { Corners().stroke(.white, style: .init(lineWidth: 3, lineCap: .round, lineJoin: .round)).padding(8) }
        default:
            CatFace().padding(.top, 8)
                .overlay(alignment: .bottomTrailing) {
                    Image(systemName: "button.programmable").font(.title2).foregroundStyle(.white, Theme.accent).padding(4)
                }
        }
    }

    private struct Corners: Shape {
        func path(in r: CGRect) -> Path {
            var p = Path()
            let l: CGFloat = 16, k: CGFloat = 8
            for (x, y, sx, sy) in [(r.minX, r.minY, 1.0, 1.0), (r.maxX, r.minY, -1, 1), (r.maxX, r.maxY, -1, -1), (r.minX, r.maxY, 1, -1)] {
                p.move(to: CGPoint(x: x, y: y + sy * l))
                p.addLine(to: CGPoint(x: x, y: y + sy * k))
                p.addQuadCurve(to: CGPoint(x: x + sx * k, y: y), control: CGPoint(x: x, y: y))
                p.addLine(to: CGPoint(x: x + sx * l, y: y))
            }
            return p
        }
    }
}

/// The camera page and the photo picker, handing back one upright photo.
struct PhotoSources: ViewModifier {
    @Binding var camera: Bool
    @Binding var library: Bool
    @Binding var item: PhotosPickerItem?
    let use: (UIImage) -> Void
    @State private var taken: UIImage?

    func body(content: Content) -> some View {
        content
            .fullScreenCover(isPresented: $camera, onDismiss: {
                // After the camera has closed: the next page can't open while it is still up.
                if let image = taken { taken = nil; use(image) }
            }) {
                CameraPicker { taken = $0 }.ignoresSafeArea()
            }
            .photosPicker(isPresented: $library, selection: $item, matching: .images)
            .onChange(of: item) { _, picked in
                guard let picked else { return }
                item = nil
                Task {
                    guard let data = try? await picked.loadTransferable(type: Data.self),
                          let image = UIImage(data: data) else { return }
                    use(image.normalized())
                }
            }
    }
}

/// The Scan tab: what a good photo looks like, and two ways to take one.
struct ScanView: View {
    @EnvironmentObject var model: AppModel
    @State private var camera = false
    @State private var library = false
    @State private var item: PhotosPickerItem?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                PageTitle(title: "Scan your cat") { if model.isSample { SampleNote() } }
                PhotoGuide()
                VStack(spacing: 12) {
                    if model.isSample {
                        // No photo picker here: a made-up result must never look like a reading of a real photo.
                        Button("Try a sample scan") { model.sampleScan() }.buttonStyle(PrimaryButtonStyle())
                    } else {
                        Button("Take a photo") { camera = true }.buttonStyle(PrimaryButtonStyle())
                            .disabled(!CameraPicker.available)
                        Button("Choose a photo") { library = true }.buttonStyle(QuietButtonStyle())
                    }
                }
                .disabled(!model.ready)
            }
            .pageColumn()
        }
        .background(Theme.page)
        .statusBarCover()
        .modifier(PhotoSources(camera: $camera, library: $library, item: $item, use: model.scan))
    }
}

/// The page over the tabs while a scan runs, then its result.
struct ScanFlowView: View {
    @EnvironmentObject var model: AppModel

    var body: some View {
        NavigationStack {
            Group {
                switch model.phase {
                case .reading: ScanSkeleton()
                case .needSecond(let a, let note): SecondPhotoView(analysis: a, note: note)
                case .asking(let questions, let name): AskOwnerView(questions: questions, name: name)
                case .done(let a): ResultView(analysis: a)
                case .notScored(let why, let signs): NotScoredView(why: why, signs: signs)
                case .failed(let why): ScanFailed(why: why)
                }
            }
            .transition(.opacity)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Theme.page)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close", systemImage: "xmark") { model.closeScan() }.tint(Theme.ink)
                }
                if model.isSample {
                    ToolbarItem(placement: .topBarTrailing) { SampleTag() }
                }
            }
        }
        .tint(Theme.accent)
        .fontDesign(.rounded)
        .preferredColorScheme(.light)
    }
}

/// The sample label inside a navigation bar, which draws its own glass around it.
struct SampleTag: View {
    var body: some View {
        Text("Sample data").font(.footnote.weight(.semibold)).foregroundStyle(Theme.sign).padding(.horizontal, 8)
    }
}

/// The outline of the result, with the steps lighting up as they run.
struct ScanSkeleton: View {
    @EnvironmentObject var model: AppModel

    private var steps: [ScanStep] {
        ScanStep.allCases.filter { $0 != .deep || model.step == .deep }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                if let photo = model.photo {
                    Theme.stone.frame(height: 296)
                        .overlay(alignment: .top) { Image(uiImage: photo).resizable().scaledToFill() }
                        .clipShape(RoundedRectangle(cornerRadius: Theme.sheetRadius))
                        .accessibilityHidden(true)
                }
                VStack(alignment: .leading, spacing: 16) {
                    ForEach(steps, id: \.self) { s in
                        HStack(spacing: 12) {
                            Image(systemName: s.rawValue < model.step.rawValue ? "checkmark.circle.fill"
                                  : s == model.step ? "circle.dotted" : "circle")
                                .foregroundStyle(s.rawValue <= model.step.rawValue ? Theme.accent : Theme.lineStrong)
                                .font(.title3)
                                .contentTransition(.symbolEffect(.replace))
                            Text(s.label)
                                .font(s == model.step ? .headline : .body)
                                .foregroundStyle(s.rawValue <= model.step.rawValue ? Theme.ink : Theme.ink3)
                        }
                        .accessibilityElement(children: .combine)
                        .accessibilityValue(s.rawValue < model.step.rawValue ? "Done" : s == model.step ? "Now" : "Next")
                    }
                }
                .card(padding: 20)
                Skeleton(width: 168, height: 36)
                Skeleton(height: 128, radius: Theme.cardRadius)
                SkeletonLines(lines: 3)
            }
            .pageColumn()
        }
    }
}

/// A photo that can't be scored: why, what to do, and any signs seen in it.
struct NotScoredView: View {
    @EnvironmentObject var model: AppModel
    let why: NotScored
    let signs: [String]
    @State private var camera = false
    @State private var library = false
    @State private var item: PhotosPickerItem?

    var body: some View {
        SheetPage(color: Theme.stone) {
            Group {
                if let photo = model.photo {
                    Color.clear.overlay(alignment: .top) { Image(uiImage: photo).resizable().scaledToFill() }.clipped()
                } else { Mascot().frame(height: 240).padding(.top, 88) }
            }
            .accessibilityHidden(true)
        } sheet: {
            VStack(alignment: .leading, spacing: 8) {
                Text("Not scored").font(.page).foregroundStyle(Theme.ink).accessibilityAddTraits(.isHeader)
                Label(why.title, systemImage: why.icon).font(.headline).foregroundStyle(Theme.ink2)
            }
            if let t = model.triage { TriageCard(triage: t) }
            Text(why.advice).font(.title3).foregroundStyle(Theme.ink).fixedSize(horizontal: false, vertical: true)
            if !signs.isEmpty {
                FactBox(title: "Seen in the photo") {
                    ForEach(signs, id: \.self) { Fact(icon: "eye", text: $0.sentenceCased, color: Theme.sign) }
                }
                if model.triage == nil { Text("If these stay, call your vet.").font(.headline).foregroundStyle(Theme.sign) }
            }
            Disclaimer()
        }
        .safeAreaInset(edge: .bottom) { FootButton(title: "Choose another photo") { library = true } }
        .modifier(PhotoSources(camera: $camera, library: $library, item: $item, use: model.scan))
    }
}

struct ScanFailed: View {
    @EnvironmentObject var model: AppModel
    let why: String
    @State private var camera = false
    @State private var library = false
    @State private var item: PhotosPickerItem?

    var body: some View {
        VStack(spacing: 20) {
            Spacer()
            Mascot().frame(width: 168, height: 168)
            Text(why).font(.title3.weight(.medium)).foregroundStyle(Theme.ink)
                .multilineTextAlignment(.center)
            Spacer()
            VStack(spacing: 12) {
                if model.photo != nil {
                    Button("Try this photo again") { model.scanAgain() }.buttonStyle(PrimaryButtonStyle())
                }
                if !model.isSample {
                    Button("Choose another photo") { library = true }.buttonStyle(QuietButtonStyle())
                }
            }
        }
        .padding(16)
        .modifier(PhotoSources(camera: $camera, library: $library, item: $item, use: model.scan))
    }
}

/// Minimal UIKit camera wrapper.
struct CameraPicker: UIViewControllerRepresentable {
    static var available: Bool { UIImagePickerController.isSourceTypeAvailable(.camera) }
    var onImage: (UIImage) -> Void
    @Environment(\.dismiss) private var dismiss

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let p = UIImagePickerController()
        p.sourceType = Self.available ? .camera : .photoLibrary
        p.delegate = context.coordinator
        return p
    }
    func updateUIViewController(_ vc: UIImagePickerController, context: Context) {}
    func makeCoordinator() -> Coordinator { Coordinator(self) }

    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let parent: CameraPicker
        init(_ p: CameraPicker) { parent = p }
        func imagePickerController(_ picker: UIImagePickerController,
                                   didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
            if let img = info[.originalImage] as? UIImage { parent.onImage(img.normalized()) }
            parent.dismiss()
        }
        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) { parent.dismiss() }
    }
}

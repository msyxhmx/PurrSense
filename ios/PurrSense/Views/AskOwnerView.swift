import PhotosUI
import SwiftUI

/// A high score on one photo: ask for another before saying anything about pain.
struct SecondPhotoView: View {
    @EnvironmentObject var model: AppModel
    let analysis: Analysis
    let note: String?
    @State private var camera = false
    @State private var library = false
    @State private var item: PhotosPickerItem?

    var body: some View {
        SheetPage(color: Theme.peach) {
            Group {
                if let photo = model.photo {
                    Color.clear.overlay(alignment: .top) { Image(uiImage: photo).resizable().scaledToFill() }.clipped()
                }
            }
            .accessibilityHidden(true)
        } sheet: {
            VStack(alignment: .leading, spacing: 8) {
                Text("One more photo").font(.page).foregroundStyle(Theme.ink).accessibilityAddTraits(.isHeader)
                Label("This one scored \(analysis.painScore)/10", systemImage: "1.circle").font(.headline).foregroundStyle(Theme.sign)
            }
            Text("One photo can mislead. Take another to check.").font(.title3).foregroundStyle(Theme.ink)
                .fixedSize(horizontal: false, vertical: true)
            if let note {
                Label(note, systemImage: "exclamationmark.circle").font(.headline).foregroundStyle(Theme.sign)
                    .padding(16).frame(maxWidth: .infinity, alignment: .leading)
                    .background(Theme.signTint, in: RoundedRectangle(cornerRadius: Theme.cardRadius))
            }
            Flow {
                Fact(icon: "1.circle", text: "Hold it at eye level", outlined: true)
                Fact(icon: "2.circle", text: "Move in close", outlined: true)
                Fact(icon: "3.circle", text: "Tap when both eyes look at you", outlined: true)
            }
            VStack(spacing: 12) {
                if model.isSample {
                    Button("Try a sample photo") { model.sampleSecond() }.buttonStyle(PrimaryButtonStyle())
                } else {
                    if CameraPicker.available {
                        Button("Take a photo") { camera = true }.buttonStyle(PrimaryButtonStyle())
                    }
                    Button("Choose a photo") { library = true }.buttonStyle(QuietButtonStyle())
                }
                Button("I can't right now") { model.skipSecond() }
                    .font(.headline).foregroundStyle(Theme.ink2).frame(minHeight: 44)
            }
            Disclaimer()
        }
        .modifier(PhotoSources(camera: $camera, library: $library, item: $item, use: model.secondPhoto))
    }
}

/// A few yes-or-no questions when the photo looks like a sick cat. An older photo needs no more answers.
struct AskOwnerView: View {
    @EnvironmentObject var model: AppModel
    let questions: [OwnerQuestion]
    let name: String
    @State private var answers: [OwnerQuestion: OwnerAnswer] = [:]

    private var older: Bool { answers[.now] == .no }
    private var shown: [OwnerQuestion] { older ? [.now] : questions }
    private var ready: Bool { shown.allSatisfy { answers[$0] != nil } }
    /// Trouble that can't wait skips the rest of the questions.
    private var urgent: Bool { questions.contains { $0.urgent && answers[$0] == $0.bad } }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                VStack(alignment: .leading, spacing: 8) {
                    Text("How is \(name)?").font(.page).foregroundStyle(Theme.ink).accessibilityAddTraits(.isHeader)
                    Text("The photo shows something to check.").font(.headline).foregroundStyle(Theme.ink2)
                }
                .padding(.bottom, 8)
                ForEach(shown, id: \.self) { q in row(q) }
            }
            .pageColumn()
        }
        .background(Theme.page)
        .safeAreaInset(edge: .bottom) {
            Button(urgent ? "See what to do now" : "See what to do") { model.answered(older ? [.now: .no] : answers) }
                .buttonStyle(PrimaryButtonStyle())
                .disabled(!ready && !urgent)
                .padding(.horizontal, 20).padding(.vertical, 8)
        }
        .sensoryFeedback(.selection, trigger: answers)
    }

    private func row(_ q: OwnerQuestion) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 12) {
                Image(systemName: q.icon).foregroundStyle(Theme.ink).frame(width: 44, height: 44)
                    .background(Theme.peach, in: Circle())
                VStack(alignment: .leading, spacing: 4) {
                    Text(q.text(name)).font(.headline).foregroundStyle(Theme.ink).fixedSize(horizontal: false, vertical: true)
                    if let h = q.hint { Text(h).font(.footnote).foregroundStyle(Theme.ink3) }
                }
            }
            Flow {
                ForEach(q == .now ? [OwnerAnswer.yes, .no] : OwnerAnswer.allCases, id: \.self) { a in
                    Chip(label: a.label, on: answers[q] == a, ground: Theme.surface) {
                        withAnimation(Theme.quick) { answers[q] = a }
                    }
                    .accessibilityLabel("\(q.text(name)) \(a.label)")
                }
            }
        }
        .card()
    }
}

/// How soon to see a vet, from the owner's answers.
struct TriageCard: View {
    let triage: Triage
    private var urgent: Bool { triage.level == .now || triage.level == .today }
    private var color: Color { urgent ? Theme.pain : triage.level == .watch ? Theme.sign : Theme.ink2 }
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Label(triage.title, systemImage: triage.icon).font(.section).foregroundStyle(color)
            Text(triage.advice).foregroundStyle(Theme.ink).fixedSize(horizontal: false, vertical: true)
            if !triage.reasons.isEmpty {
                Flow { ForEach(triage.reasons, id: \.self) { Fact(icon: $0.icon, text: $0.short, color: color) } }
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(urgent ? Theme.painTint : triage.level == .watch ? Theme.signTint : Theme.surface,
                    in: RoundedRectangle(cornerRadius: Theme.cardRadius))
        .accessibilityElement(children: .combine)
    }
}

extension OwnerQuestion {
    /// The trouble in a word or two, for the advice card.
    var short: String {
        switch self {
        case .now: "Now"
        case .breathing: "Breathing"
        case .weak: "Collapsed or hard to wake"
        case .pee: "Peeing"
        case .eating: "Not eating as usual"
        case .eye: "Eye"
        case .nose: "Nose"
        case .vomiting: "Vomiting or diarrhoea"
        case .quiet: "Hiding, limping or quiet"
        }
    }
}

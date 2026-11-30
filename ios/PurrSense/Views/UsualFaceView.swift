import SwiftUI

/// On a cat's page: what is normal for this cat's face, so later scans count only what goes beyond it.
struct UsualFaceCard: View {
    let cat: Cat
    /// The scores of the cat's last scored photo, to start from.
    let last: Grimace?
    @State private var usual: Grimace?
    @State private var editing = false

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Usual face").font(.subheadline.weight(.medium)).foregroundStyle(Theme.ink)
            if let u = usual {
                Flow {
                    ForEach(GrimaceUnit.allCases.filter { $0.score(u) > 0 }, id: \.self) { unit in
                        Fact(icon: "checkmark.circle", text: "\(unit.name): \(unit.words[unit.score(u)].lowercased())")
                    }
                }
                Text("Scans count only what goes beyond this.").font(.footnote).foregroundStyle(Theme.ink2)
            } else {
                Text("Some cats always look sleepy or hold their ears apart. Tell PurrSense what's normal for \(cat.name), so it isn't counted as pain.")
                    .font(.subheadline).foregroundStyle(Theme.ink2).fixedSize(horizontal: false, vertical: true)
            }
            Button(usual == nil ? "Set usual face" : "Change usual face") { editing = true }
                .buttonStyle(QuietButtonStyle())
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Theme.surface, in: RoundedRectangle(cornerRadius: Theme.cardRadius))
        .onAppear { usual = UsualFace.of(cat.id) }
        .sheet(isPresented: $editing) {
            UsualFaceEditor(cat: cat, start: usual ?? Grimace(), last: last) { g in
                UsualFace.save(g, for: cat.id)
                usual = UsualFace.of(cat.id)
            }
        }
    }
}

struct UsualFaceEditor: View {
    let cat: Cat
    @State var face: Grimace
    let last: Grimace?
    let save: (Grimace) -> Void
    @Environment(\.dismiss) private var dismiss

    init(cat: Cat, start: Grimace, last: Grimace?, save: @escaping (Grimace) -> Void) {
        self.cat = cat; _face = State(initialValue: start); self.last = last; self.save = save
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    Text("How does \(cat.name) look on a good day?").font(.title3).foregroundStyle(Theme.ink)
                        .fixedSize(horizontal: false, vertical: true)
                    if let last, last.total > 0 {
                        Button("Start from the last photo") { withAnimation(Theme.quick) { face = last } }
                            .buttonStyle(QuietButtonStyle())
                    }
                    ForEach(GrimaceUnit.allCases, id: \.self) { unit in
                        VStack(alignment: .leading, spacing: 8) {
                            Text(unit.name).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.ink)
                            Picker(unit.name, selection: binding(unit)) {
                                ForEach(0..<3) { Text(unit.short[$0]).tag($0) }
                            }
                            .pickerStyle(.segmented)
                            Text(unit.words[unit.score(face)]).font(.footnote).foregroundStyle(Theme.ink2)
                        }
                    }
                    Label("Set this only from how \(cat.name) looks when well. Anything beyond it still counts, and signs like discharge always do.",
                          systemImage: "info.circle")
                        .font(.footnote).foregroundStyle(Theme.ink2).fixedSize(horizontal: false, vertical: true)
                    if face.total > 0 {
                        Button("Clear usual face", role: .destructive) { withAnimation(Theme.quick) { face = Grimace() } }
                            .font(.headline).frame(maxWidth: .infinity, minHeight: 44)
                    }
                }
                .padding(16)
            }
            .background(Theme.page)
            .navigationTitle("Usual face")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Save") { save(face); dismiss() }.fontWeight(.semibold) }
            }
        }
    }

    private func binding(_ unit: GrimaceUnit) -> Binding<Int> {
        Binding(get: { unit.score(face) }, set: { v in
            switch unit {
            case .ears: face.ears = v
            case .eyes: face.eyes = v
            case .muzzle: face.muzzle = v
            case .whiskers: face.whiskers = v
            case .head: face.head = v
            }
        })
    }
}

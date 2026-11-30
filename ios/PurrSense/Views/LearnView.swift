import SwiftUI

/// The Feline Grimace Scale, shown on the drawn face: pick a part, then move it from 0 to 2.
struct LearnView: View {
    @State private var unit: GrimaceUnit = .ears
    @State private var score = 2

    var body: some View {
        NavigationStack {
            page
                .navigationTitle("Learn")
                .navigationBarTitleDisplayMode(.inline)
        }
    }

    private var page: some View {
        SheetPage(color: Theme.peach, heroHeight: 416) {
            ZStack(alignment: .bottom) {
                Sparkles().padding(.top, 56)
                CatFace(unit.grimace(score)).padding(.top, 80)
            }
            .padding(.bottom, Theme.sheetRadius)
        } sheet: {
            VStack(alignment: .leading, spacing: 8) {
                Text("How cats show pain").font(.page).foregroundStyle(Theme.ink).accessibilityAddTraits(.isHeader)
                Text(unit.words[score]).font(.headline).foregroundStyle(Theme.ink2).contentTransition(.opacity)
            }
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(GrimaceUnit.allCases, id: \.self) { u in
                        Chip(label: u.name, on: u == unit, ground: Theme.surface) { withAnimation(Theme.quick) { unit = u } }
                    }
                }
                .padding(.horizontal, 20)
            }
            .padding(.horizontal, -20)
            Picker("Score", selection: $score.animation(Theme.quick)) {
                Text("0").tag(0); Text("1").tag(1); Text("2").tag(2)
            }
            .pickerStyle(.segmented)
            VStack(alignment: .leading, spacing: 8) {
                Text("Five parts, 0 to 2 each").font(.headline).foregroundStyle(Theme.ink)
                Text("Vets check a cat again at 4 or more out of 10.").foregroundStyle(Theme.ink2)
                Text("Feline Grimace Scale, Evangelista et al., Scientific Reports, 2019. The face is a drawing, not a reference picture.")
                    .font(.footnote).foregroundStyle(Theme.ink3)
            }
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.surface, in: RoundedRectangle(cornerRadius: Theme.cardRadius))
            Color.clear.frame(height: 64) // clear of the tab bar
        }
        .sensoryFeedback(.selection, trigger: score)
        .sensoryFeedback(.selection, trigger: unit)
    }
}

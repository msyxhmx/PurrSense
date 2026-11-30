import SwiftUI

/// The History tab: every reading of every cat, including scans that matched none.
struct HistoryView: View {
    @EnvironmentObject var model: AppModel
    @State private var only: String?
    @State private var opened: Reading?

    private var shown: [Reading] { model.everyReading.filter { only == nil || $0.catId == only } }
    private var days: [(day: String, readings: [Reading])] {
        var out: [(day: String, readings: [Reading])] = []
        for r in shown {
            if out.last?.day == r.date.dayLabel { out[out.count - 1].readings.append(r) }
            else { out.append((r.date.dayLabel, [r])) }
        }
        return out
    }
    private var hasUnknown: Bool { !(model.readings[Limits.unknownCat] ?? []).isEmpty }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                PageTitle(title: "History") { if model.isSample { SampleNote() } }
                if let problem = model.startProblem {
                    StartProblem(text: problem)
                } else if !model.readingsLoaded {
                    ForEach(0..<5, id: \.self) { _ in Skeleton(height: 76, radius: Theme.cardRadius) }
                } else if model.everyReading.isEmpty {
                    VStack(spacing: 16) {
                        Mascot().frame(height: 168)
                        Text(model.historyProblem ? "History could not be loaded." : "No readings yet")
                            .font(.headline).foregroundStyle(Theme.ink)
                        if model.historyProblem {
                            Button("Try again") { Task { await model.loadReadings() } }.buttonStyle(PrimaryButtonStyle())
                        } else {
                            Button("Scan a cat") { model.tab = .scan }.buttonStyle(PrimaryButtonStyle())
                        }
                    }
                    .card()
                } else {
                    chips
                    if model.historyProblem {
                        Label("Some readings could not be loaded. Pull down to try again.", systemImage: "wifi.slash")
                            .font(.footnote).foregroundStyle(Theme.sign)
                    }
                    ForEach(days, id: \.day) { d in
                        VStack(alignment: .leading, spacing: 12) {
                            SectionTitle(title: d.day)
                            ReadingList(readings: d.readings, showCat: true) { opened = $0 }
                        }
                    }
                }
            }
            .pageColumn()
        }
        .background(Theme.page)
        .statusBarCover()
        .refreshable { await model.loadReadings() }
        .sheet(item: $opened) { ReadingSheet(reading: $0) }
    }

    private var chips: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                Chip(label: "All", on: only == nil) { pick(nil) }
                ForEach(model.cats) { c in Chip(label: c.name, on: only == c.id) { pick(c.id) } }
                if hasUnknown { Chip(label: "Unmatched", on: only == Limits.unknownCat) { pick(Limits.unknownCat) } }
            }
            .padding(.horizontal, 16)
        }
        .padding(.horizontal, -16)
        .sensoryFeedback(.selection, trigger: only)
    }

    private func pick(_ id: String?) { withAnimation(Theme.quick) { only = id } }
}

/// Readings as rows in one card.
struct ReadingList: View {
    @EnvironmentObject var model: AppModel
    let readings: [Reading]
    var showCat = false
    var ground: Color = Theme.paper
    let open: (Reading) -> Void

    var body: some View {
        VStack(spacing: 0) {
            ForEach(readings) { r in
                Button { open(r) } label: { row(r) }.buttonStyle(.plain)
                if r.id != readings.last?.id { Divider().overlay(Theme.line) }
            }
        }
        .background(ground, in: RoundedRectangle(cornerRadius: Theme.cardRadius))
    }

    private func row(_ r: Reading) -> some View {
        let v = r.verdict(threshold: model.threshold)
        return HStack(spacing: 12) {
            if let photo = PhotoStore.photo(ofReading: r.id) {
                Image(uiImage: photo).resizable().scaledToFill().frame(width: 48, height: 48).clipShape(Circle())
                    .accessibilityHidden(true)
            } else if showCat { CatPortrait(cat: model.cat(r.catId), size: 48, tense: v == .pain) }
            VStack(alignment: .leading, spacing: 4) {
                Text(showCat ? (model.cat(r.catId)?.name ?? "Unmatched cat") : r.date.dayLabel)
                    .font(.headline).foregroundStyle(Theme.ink)
                Text(showCat ? r.date.formatted(date: .omitted, time: .shortened) : "\(r.mood.sentenceCased) mood")
                    .font(.subheadline).foregroundStyle(Theme.ink3)
            }
            Spacer(minLength: 0)
            VStack(alignment: .trailing, spacing: 4) {
                if let why = r.notScored {
                    Text("Not scored").font(.headline).foregroundStyle(Theme.ink2)
                    Text(why.title).font(.footnote).foregroundStyle(Theme.ink3)
                } else {
                    Text("\(r.painScore)/10").font(.headline).monospacedDigit().foregroundStyle(Theme.ink)
                    Label(v.short, systemImage: v.icon).font(.footnote.weight(.medium)).foregroundStyle(v.color)
                }
            }
            Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Theme.ink3)
        }
        .padding(16)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }
}

/// One past reading, with its photo when this phone has it.
struct ReadingSheet: View {
    @EnvironmentObject var model: AppModel
    let reading: Reading

    var body: some View {
        let v = reading.verdict(threshold: model.threshold)
        let cat = model.cat(reading.catId)
        let photo = PhotoStore.photo(ofReading: reading.id)
        SheetPage(color: reading.notScored == nil ? v.pastel : Theme.stone, heroHeight: photo == nil ? 264 : 360) {
            if let photo {
                Color.clear.overlay(alignment: .top) { Image(uiImage: photo).resizable().scaledToFill() }.clipped()
                    .accessibilityHidden(true)
            } else { ZStack(alignment: .bottom) {
                Sparkles(on: v == .calm).padding(.top, 24)
                if let cat { CatFigure(cat: cat, tense: v == .pain).padding(.top, 40) }
                else { Image(systemName: "questionmark").font(.system(size: 88, weight: .medium)).foregroundStyle(.white).padding(.bottom, 64) }
            }
            .padding(.bottom, Theme.sheetRadius) }
        } sheet: {
            VStack(alignment: .leading, spacing: 8) {
                HStack(alignment: .firstTextBaseline) {
                    Text(cat?.name ?? "Unmatched cat").font(.page).foregroundStyle(Theme.ink)
                    Spacer(minLength: 8)
                    if reading.notScored == nil {
                        Text("\(reading.painScore)/10").font(.title.weight(.bold)).monospacedDigit().foregroundStyle(Theme.ink)
                    }
                }
                if let why = reading.notScored {
                    Label("Not scored: \(why.title.lowercased())", systemImage: why.icon).font(.headline).foregroundStyle(Theme.ink2)
                } else {
                    Label(v.title, systemImage: v.icon).font(.headline).foregroundStyle(v.color)
                }
            }
            if let t = TriageStore.triage(reading.id) { TriageCard(triage: t) }
            FactBox(title: "\(reading.date.dayLabel), \(reading.date.formatted(date: .omitted, time: .shortened))") {
                Fact(icon: MoodLook.icon(reading.mood), text: "\(reading.mood.sentenceCased) mood")
                ForEach(reading.signs, id: \.self) { Fact(icon: "eye", text: $0.sentenceCased, color: Theme.sign) }
            }
            if let why = reading.notScored {
                Text(why.advice).font(.title3).foregroundStyle(Theme.ink).fixedSize(horizontal: false, vertical: true)
            } else {
                Text(NoteCheck.show(reading, name: cat?.name ?? "your cat", threshold: model.threshold)).font(.title3).foregroundStyle(Theme.ink).fixedSize(horizontal: false, vertical: true)
            }
            if reading.notScored == nil, let g = reading.grimace {
                VStack(alignment: .leading, spacing: 16) {
                    ForEach(GrimaceUnit.allCases, id: \.self) { UnitRow(unit: $0, score: $0.score(g)) }
                    Divider()
                    Text(ScoreSum.text(face: g.total, usual: reading.usualTaken,
                                       margin: max(reading.painScore - g.total + reading.usualTaken, 0), score: reading.painScore))
                        .font(.footnote).foregroundStyle(Theme.ink2)
                }
                .padding(16)
                .background(Theme.surface, in: RoundedRectangle(cornerRadius: Theme.cardRadius))
            }
            if let summary = reading.deepSummary {
                VStack(alignment: .leading, spacing: 8) {
                    Text("Deep Check").font(.subheadline).foregroundStyle(Theme.ink2)
                    Text(DeepCard.words(reading.deepUrgency ?? "")).font(.headline).foregroundStyle(Theme.ink)
                    Text(summary).foregroundStyle(Theme.ink2).fixedSize(horizontal: false, vertical: true)
                }
                .padding(16)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Theme.surface, in: RoundedRectangle(cornerRadius: Theme.cardRadius))
            }
            if model.isSample { SampleNote() }
            Disclaimer()
        }
        .presentationDetents([.large])
        .presentationDragIndicator(.visible)
        .fontDesign(.rounded)
        .preferredColorScheme(.light)
    }
}

import Charts
import SwiftUI

/// One cat: it stands on its own colour, with how it has been on the sheet below.
struct CatDetailView: View {
    @EnvironmentObject var model: AppModel
    let catId: String
    @State private var opened: Reading?

    var body: some View {
        if let cat = model.cat(catId) {
            let list = model.scored(catId)
            let every = model.readings[catId] ?? []
            SheetPage(color: model.color(of: cat)) { hero(cat) } sheet: {
                VStack(alignment: .leading, spacing: 8) {
                    Text(cat.name).font(.page).foregroundStyle(Theme.ink).accessibilityAddTraits(.isHeader)
                    if !cat.appearance.isEmpty {
                        Label(cat.appearance, systemImage: "pawprint")
                            .font(.subheadline).foregroundStyle(Theme.ink3)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
                if !model.readingsLoaded {
                    Skeleton(height: 136, radius: Theme.cardRadius)
                    SkeletonLines(lines: 3)
                } else if let last = list.first {
                    let v = last.verdict(threshold: model.threshold)
                    FactBox(title: "Last reading · \(last.date.dayLabel)") {
                        Fact(icon: v.icon, text: v.title, color: v.color)
                        Fact(icon: "gauge.with.needle", text: "Pain \(last.painScore)/10")
                        Fact(icon: MoodLook.icon(last.mood), text: "\(last.mood.sentenceCased) mood")
                        ForEach(last.signs, id: \.self) { Fact(icon: "eye", text: $0.sentenceCased, color: Theme.sign) }
                    }
                    UsualFaceCard(cat: cat, last: last.grimace)
                    PhotoGallery(readings: every, threshold: model.threshold) { opened = $0 }
                    summary(cat)
                    if list.count > 1 {
                        VStack(alignment: .leading, spacing: 16) {
                            SectionTitle(title: "Pain trend")
                            PainChart(readings: list, threshold: model.threshold).frame(height: 192)
                        }
                    }
                    VStack(alignment: .leading, spacing: 12) {
                        SectionTitle(title: "Readings")
                        ReadingList(readings: every, ground: Theme.surface) { opened = $0 }
                    }
                } else {
                    // Photos, but none that could be scored.
                    PhotoGallery(readings: every, threshold: model.threshold) { opened = $0 }
                    UsualFaceCard(cat: cat, last: nil)
                }
            }
            .safeAreaInset(edge: .bottom) {
                FootButton(title: "Scan \(cat.name)") {
                    model.homePath = []
                    model.tab = .scan
                }
            }
            .navigationTitle("Details")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                if model.isSample { ToolbarItem(placement: .topBarTrailing) { SampleTag() } }
            }
            .task(id: list.first?.id) { await model.loadTrend(for: cat) }
            .sheet(item: $opened) { ReadingSheet(reading: $0) }
        }
    }

    private func hero(_ cat: Cat) -> some View {
        ZStack(alignment: .bottom) {
            if PhotoStore.cutout(for: cat.id) == nil, let photo = PhotoStore.photo(for: cat.id) {
                Color.clear.overlay(alignment: .top) { Image(uiImage: photo).resizable().scaledToFill() }.clipped()
            } else {
                Sparkles(on: !model.worried(cat)).padding(.top, 72)
                CatFigure(cat: cat, tense: model.worried(cat)).padding(.top, 104).padding(.bottom, Theme.sheetRadius)
            }
        }
        .accessibilityHidden(true)
    }

    @ViewBuilder private func summary(_ cat: Cat) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            SectionTitle(title: "This week")
            if let t = model.trends[cat.id] {
                Text(t.0).foregroundStyle(Theme.ink2).fixedSize(horizontal: false, vertical: true)
                Label(t.1 == .onDevice ? "Written on this iPhone" : t.1 == .cloud ? "Written in the cloud" : "From the scores",
                      systemImage: t.1 == .onDevice ? "iphone" : t.1 == .cloud ? "cloud" : "equal.square")
                    .font(.footnote).foregroundStyle(Theme.ink3)
            } else if model.trendFailed.contains(cat.id) {
                Button("Summary not available. Try again") { Task { await model.loadTrend(for: cat) } }
                    .font(.subheadline.weight(.medium)).foregroundStyle(Theme.accent).frame(minHeight: 44)
            } else {
                SkeletonLines(lines: 2)
            }
        }
    }
}

/// Every photo of a cat that was read, each with what it scored.
struct PhotoGallery: View {
    let readings: [Reading]
    let threshold: Int
    let open: (Reading) -> Void
    @State private var only: Verdict?
    @State private var unscored = false
    @Environment(\.dynamicTypeSize) private var size

    private var photos: [(reading: Reading, image: UIImage)] {
        readings.compactMap { r in PhotoStore.photo(ofReading: r.id).map { (r, $0) } }
    }
    private func count(_ v: Verdict) -> Int {
        photos.count { $0.reading.notScored == nil && $0.reading.verdict(threshold: threshold) == v }
    }
    private var columns: [GridItem] {
        Array(repeating: GridItem(.flexible(), spacing: 12), count: size.isAccessibilitySize ? 1 : 2)
    }

    var body: some View {
        let all = photos
        if !all.isEmpty {
            VStack(alignment: .leading, spacing: 12) {
                SectionTitle(title: "Photos") {
                    Text("\(all.count)").font(.headline).monospacedDigit().foregroundStyle(Theme.ink3)
                }
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        Chip(label: "All \(all.count)", on: only == nil && !unscored, ground: Theme.surface) { pick(nil) }
                        ForEach([Verdict.pain, .unsure, .signs, .calm], id: \.self) { v in
                            if count(v) > 0 {
                                Chip(label: "\(v.short) \(count(v))", on: only == v, ground: Theme.surface) { pick(v) }
                            }
                        }
                        let n = all.count { $0.reading.notScored != nil }
                        if n > 0 {
                            Chip(label: "Not scored \(n)", on: unscored, ground: Theme.surface) {
                                withAnimation(Theme.quick) { only = nil; unscored = true }
                            }
                        }
                    }
                    .padding(.horizontal, 20)
                }
                .padding(.horizontal, -20)
                .sensoryFeedback(.selection, trigger: only)
                LazyVGrid(columns: columns, spacing: 12) {
                    ForEach(all.filter { p in
                        if unscored { return p.reading.notScored != nil }
                        return only == nil || (p.reading.notScored == nil && p.reading.verdict(threshold: threshold) == only)
                    }, id: \.reading.id) { p in
                        Button { open(p.reading) } label: { PhotoTile(reading: p.reading, image: p.image, threshold: threshold) }
                            .buttonStyle(SinkStyle())
                    }
                }
            }
        }
    }

    private func pick(_ v: Verdict?) { withAnimation(Theme.quick) { only = v; unscored = false } }
}

struct PhotoTile: View {
    let reading: Reading
    let image: UIImage
    let threshold: Int
    var body: some View {
        let v = reading.verdict(threshold: threshold)
        VStack(alignment: .leading, spacing: 0) {
            Color.clear.frame(height: 168)
                .overlay(alignment: .top) { Image(uiImage: image).resizable().scaledToFill() }
                .clipped()
            VStack(alignment: .leading, spacing: 4) {
                if let why = reading.notScored {
                    Label("Not scored", systemImage: why.icon).font(.headline).foregroundStyle(Theme.ink2).frame(minHeight: 28)
                    Text(why.title).font(.subheadline).foregroundStyle(Theme.ink2).lineLimit(1).minimumScaleFactor(0.8)
                } else {
                HStack(alignment: .firstTextBaseline, spacing: 0) {
                    Text("\(reading.painScore)").font(.title2.weight(.bold)).foregroundStyle(Theme.ink)
                    Text("/10").font(.subheadline.weight(.semibold)).foregroundStyle(Theme.ink3)
                    Spacer(minLength: 4)
                    Image(systemName: v.icon).font(.headline).foregroundStyle(v.color)
                }
                .monospacedDigit()
                Text(v.short).font(.subheadline.weight(.medium)).foregroundStyle(v.color)
                }
            }
            .padding(12)
        }
        .background(reading.notScored == nil ? v.tint : Theme.sunk)
        .clipShape(RoundedRectangle(cornerRadius: Theme.cardRadius))
        .accessibilityElement()
        .accessibilityLabel("Photo, \(reading.date.dayLabel). " + (reading.notScored.map { "Not scored: \($0.title)" } ?? "Pain \(reading.painScore) of 10, \(v.title)"))
    }
}

/// Pain score over time: one line, the vet threshold as a dashed line, and a tap to read a day.
struct PainChart: View {
    let readings: [Reading]
    let threshold: Int
    var mini = false
    @State private var picked: Date?

    private var points: [Reading] { readings.sorted { $0.createdAt < $1.createdAt } }
    private var near: Reading? {
        guard let picked else { return nil }
        return points.min { abs($0.date.timeIntervalSince(picked)) < abs($1.date.timeIntervalSince(picked)) }
    }
    private var label: String {
        "Pain scores, oldest first: " + points.map { "\($0.date.dayLabel) \($0.painScore)" }.joined(separator: ", ")
    }

    var body: some View {
        Chart {
            RuleMark(y: .value("Vets check again", threshold))
                .lineStyle(.init(lineWidth: 1, dash: [4, 4]))
                .foregroundStyle(Theme.pain.opacity(0.7))
                .annotation(position: .top, alignment: .leading, spacing: 4) {
                    if !mini {
                        Text("Vets check again at \(threshold)").font(.caption).foregroundStyle(Theme.ink2)
                    }
                }
            ForEach(points) { r in
                LineMark(x: .value("Day", r.date), y: .value("Pain score", r.painScore))
                    .lineStyle(.init(lineWidth: 2, lineCap: .round, lineJoin: .round))
                    .foregroundStyle(Theme.ink2)
            }
            ForEach(points) { r in
                PointMark(x: .value("Day", r.date), y: .value("Pain score", r.painScore))
                    .symbol {
                        Circle().fill(r.painScore >= threshold ? Theme.pain : Theme.calm)
                            .frame(width: mini ? 6 : 12, height: mini ? 6 : 12)
                            .overlay(Circle().strokeBorder(Theme.paper, lineWidth: mini ? 1 : 2))
                    }
            }
            if let r = near, !mini {
                RuleMark(x: .value("Day", r.date)).foregroundStyle(Theme.lineStrong)
                    .annotation(position: .top, overflowResolution: .init(x: .fit(to: .chart), y: .fit(to: .chart))) {
                        Text("\(r.painScore)/10 · \(r.date.dayLabel)")
                            .font(.footnote.weight(.semibold)).foregroundStyle(Theme.ink)
                            .padding(8)
                            .background(Theme.paper, in: RoundedRectangle(cornerRadius: 8))
                            .shadow(color: Theme.ink.opacity(0.14), radius: 4, y: 2)
                    }
            } else if let last = points.last, !mini {
                PointMark(x: .value("Day", last.date), y: .value("Pain score", last.painScore))
                    .symbolSize(0)
                    .annotation(position: .top, spacing: 8) {
                        Text("\(last.painScore)").font(.footnote.weight(.semibold)).foregroundStyle(Theme.ink)
                    }
            }
        }
        .chartYScale(domain: 0...10)
        .chartXScale(range: .plotDimension(padding: mini ? 8 : 12))
        .chartYAxis {
            if !mini {
                AxisMarks(position: .leading, values: [0, 5, 10]) { _ in
                    AxisGridLine().foregroundStyle(Theme.line)
                    AxisValueLabel().foregroundStyle(Theme.ink3)
                }
            }
        }
        .chartXAxis {
            if !mini {
                // The first and last day only, held inside the chart so neither is cut off.
                if let first = points.first {
                    AxisMarks(values: [first.date]) { _ in
                        AxisValueLabel(format: .dateTime.day().month(.abbreviated), anchor: .topLeading).foregroundStyle(Theme.ink3)
                    }
                }
                if let last = points.last, last.date.dayLabel != points.first?.date.dayLabel {
                    AxisMarks(values: [last.date]) { _ in
                        AxisValueLabel(format: .dateTime.day().month(.abbreviated), anchor: .topTrailing).foregroundStyle(Theme.ink3)
                    }
                }
            }
        }
        .chartXSelection(value: $picked)
        .allowsHitTesting(!mini)
        .accessibilityElement()
        .accessibilityLabel(label)
    }
}

/// The page for a new cat: its photo, a name and a description.
struct AddCatView: View {
    @EnvironmentObject var model: AppModel
    @Environment(\.dismiss) private var dismiss
    let draft: CatDraft
    @State private var name = ""
    @State private var appearance = ""
    @FocusState private var naming: Bool

    /// The draft as it is now: the description arrives after the page has opened.
    private var now: CatDraft { model.draft ?? draft }
    private var canSave: Bool {
        !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && !now.looking && now.problem == nil
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    Theme.stone.frame(height: 264)
                        .overlay(alignment: .top) { Image(uiImage: now.photo).resizable().scaledToFill() }
                        .clipShape(RoundedRectangle(cornerRadius: Theme.sheetRadius))
                        .accessibilityHidden(true)
                    if let problem = now.problem {
                        Label(problem, systemImage: "exclamationmark.circle")
                            .font(.headline).foregroundStyle(Theme.pain)
                            .card()
                    } else {
                        field("Name") {
                            TextField("Name", text: $name)
                                .textInputAutocapitalization(.words)
                                .autocorrectionDisabled() // it turns Tompok into Tompkins
                                .focused($naming)
                                .submitLabel(.done)
                        }
                        .onChange(of: name) { _, v in if v.count > Limits.name { name = String(v.prefix(Limits.name)) } }
                        field("Coat and marks") {
                            if now.looking {
                                SkeletonLines(lines: 2)
                            } else {
                                TextField("White left paw, notch in right ear", text: $appearance, axis: .vertical)
                                    .lineLimit(2...5)
                            }
                        }
                        .onChange(of: appearance) { _, v in
                            if v.count > Limits.appearance { appearance = String(v.prefix(Limits.appearance)) }
                        }
                        Label("Stored on this iPhone only", systemImage: "lock.iphone")
                            .font(.footnote).foregroundStyle(Theme.ink3)
                    }
                }
                .pageColumn()
            }
            .scrollDismissesKeyboard(.interactively)
            .background(Theme.page)
            .safeAreaInset(edge: .bottom) {
                Group {
                    if now.problem == nil {
                        Button("Save") { model.saveCat(now, name: name, appearance: appearance) }
                            .buttonStyle(PrimaryButtonStyle()).disabled(!canSave)
                    } else {
                        Button("Close") { dismiss() }.buttonStyle(QuietButtonStyle())
                    }
                }
                .padding(16)
            }
            .navigationTitle("Add a cat")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } } }
        }
        .tint(Theme.accent)
        .fontDesign(.rounded)
        .preferredColorScheme(.light)
        .onAppear { appearance = now.appearance }
        .onChange(of: now.appearance) { _, v in if appearance.isEmpty { appearance = v } }
    }

    private func field<F: View>(_ label: String, @ViewBuilder _ content: () -> F) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(label).font(.subheadline.weight(.medium)).foregroundStyle(Theme.ink2)
            content()
                .padding(12)
                .frame(maxWidth: .infinity, minHeight: 52, alignment: .leading)
                .background(Theme.paper, in: RoundedRectangle(cornerRadius: Theme.cardRadius))
        }
    }
}

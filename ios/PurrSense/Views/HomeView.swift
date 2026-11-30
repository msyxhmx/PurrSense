import SwiftUI

/// Home: what needs a look on the banner, then your cats.
struct HomeView: View {
    @EnvironmentObject var model: AppModel
    @State private var showSettings = false
    @State private var only: Filter = .all
    @Environment(\.dynamicTypeSize) private var size

    enum Filter: String, CaseIterable {
        case all = "All", check = "To check", fine = "Looks fine"
    }

    private var shown: [Cat] {
        model.cats.filter { cat in
            guard only != .all else { return true }
            guard let r = model.latest(cat) else { return false }
            return (r.verdict(threshold: model.threshold) == .calm) == (only == .fine)
        }
    }

    var body: some View {
        NavigationStack(path: $model.homePath) {
            ScrollView {
                VStack(alignment: .leading, spacing: 24) {
                    header
                    if let problem = model.startProblem {
                        StartProblem(text: problem)
                    } else if !model.ready {
                        HomeSkeleton()
                    } else {
                        content
                    }
                }
                .pageColumn()
            }
            .background(Theme.page)
            .statusBarCover()
            .toolbar(.hidden, for: .navigationBar)
            .refreshable { await model.loadReadings() }
            .navigationDestination(for: Place.self) { place in
                switch place { case .cat(let id): CatDetailView(catId: id) }
            }
            .sheet(isPresented: $showSettings) { SettingsView() }
        }
    }

    private var header: some View {
        HStack(spacing: 12) {
            Button { showSettings = true } label: { RoundIcon(icon: "person") }
                .accessibilityLabel("Settings")
            VStack(alignment: .leading, spacing: 4) {
                Text("PurrSense").font(.headline).foregroundStyle(Theme.ink)
                    .accessibilityAddTraits(.isHeader)
                Text(greeting).font(.subheadline).foregroundStyle(Theme.ink3).lineLimit(1).minimumScaleFactor(0.7)
            }
            Spacer(minLength: 0)
            if model.isSample { SampleNote(icon: false) }
            Button {
                if let w = model.worries.first { model.homePath = [.cat(w.cat.id)] } else { model.tab = .history }
            } label: { RoundIcon(icon: "bell", dot: !model.worries.isEmpty) }
                .accessibilityLabel(model.worries.isEmpty ? "No alerts" : "Alert: \(model.worries[0].cat.name) may be in pain")
        }
        .buttonStyle(SinkStyle(scale: 0.96))
        .dynamicTypeSize(...DynamicTypeSize.xxLarge)
    }

    @ViewBuilder private var content: some View {
        if model.cats.isEmpty {
            PhotoMenu(forNewCat: true) {
                Banner(title: "Add your\nfirst cat", action: "Add a cat", color: Theme.lilac) { Mascot().padding(.top, 8) }
            }
        } else if let w = model.worries.first {
            Button { model.homePath = [.cat(w.cat.id)] } label: {
                Banner(title: "\(w.cat.name) may\nbe in pain", action: "See \(w.reading.painScore)/10", color: Theme.pink, sparkles: false,
                       rise: PhotoStore.cutout(for: w.cat.id) != nil) {
                    CatFigure(cat: w.cat, tense: true)
                }
            }
            .buttonStyle(SinkStyle())
        } else if let cat = model.homeCat {
            Button { model.tab = .scan } label: {
                Banner(title: "How is\n\(cat.name) today?", action: "Scan now", color: Theme.lilac) { CatFigure(cat: cat) }
            }
            .buttonStyle(SinkStyle())
        }

        if !model.cats.isEmpty {
            VStack(alignment: .leading, spacing: 12) {
                SectionTitle(title: "Your cats") {
                    Button("See history") { model.tab = .history }
                        .font(.subheadline).foregroundStyle(Theme.ink3)
                        .frame(minHeight: 44)
                }
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(Filter.allCases, id: \.self) { f in
                            Chip(label: f.rawValue, on: only == f) { withAnimation(Theme.quick) { only = f } }
                        }
                    }
                    .padding(.horizontal, 16)
                }
                .scrollClipDisabled()
                .padding(.horizontal, -16)
                .sensoryFeedback(.selection, trigger: only)
                grid
            }
        }
        BrainTile(onDevice: model.onDeviceReady) { showSettings = true }
    }

    private var columns: Int { size.isAccessibilitySize ? 1 : 2 }

    /// Two columns of cards at different heights, so the page is not a table.
    private var grid: some View {
        HStack(alignment: .top, spacing: 12) {
            ForEach(0..<columns, id: \.self) { column in
                VStack(spacing: 12) {
                    ForEach(Array(shown.enumerated()), id: \.element.id) { i, cat in
                        if i % columns == column {
                            Button { model.homePath = [.cat(cat.id)] } label: {
                                CatCard(cat: cat, height: (i / columns + column) % 2 == 0 ? 128 : 160)
                            }
                            .buttonStyle(SinkStyle())
                        }
                    }
                    if only == .all, shown.count % columns == column {
                        PhotoMenu(forNewCat: true) { AddTile() }
                    }
                    if shown.isEmpty, column == 0 {
                        Text("None").font(.headline).foregroundStyle(Theme.ink3).frame(minHeight: 96)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .top)
            }
        }
    }

    private var greeting: String {
        switch Calendar.current.component(.hour, from: .now) {
        case 5..<12: "Good morning"
        case 12..<18: "Good afternoon"
        default: "Good evening"
        }
    }
}

/// The flat banner at the top of Home: a few words, and a cat whose ears rise over the edge.
struct Banner<Figure: View>: View {
    let title: String
    let action: String
    let color: Color
    var sparkles = true
    /// The figure is taller than the banner.
    var rise = true
    @ViewBuilder let figure: Figure
    @Environment(\.dynamicTypeSize) private var size

    var body: some View {
        HStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 16) {
                Text(title).font(.title2.weight(.semibold)).foregroundStyle(Theme.ink)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                BlackPill(label: action)
            }
            .padding(20)
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, minHeight: 152, alignment: .leading)
        .background(alignment: .trailing) {
            ZStack(alignment: .bottomTrailing) {
                color
                Sparkles(on: sparkles).frame(width: 200)
            }
            .clipShape(RoundedRectangle(cornerRadius: Theme.heroRadius))
        }
        .overlay(alignment: .bottomTrailing) {
            if !size.isAccessibilitySize {
                figure.frame(width: 208, height: 208)
                    .clipShape(UnevenRoundedRectangle(bottomTrailingRadius: Theme.heroRadius))
                    .allowsHitTesting(false)
            }
        }
        .padding(.top, rise ? 32 : 0) // room for the ears
        .accessibilityElement(children: .combine)
    }
}

struct CatCard: View {
    @EnvironmentObject var model: AppModel
    let cat: Cat
    let height: CGFloat

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            CatPanel(cat: cat, color: model.color(of: cat), tense: model.worried(cat)).frame(height: height)
            VStack(alignment: .leading, spacing: 8) {
                Text(cat.name).font(.cardTitle).foregroundStyle(Theme.ink).lineLimit(1)
                if let r = model.latest(cat) {
                    Text("\(Text("Pain ").foregroundStyle(Theme.ink3))\(Text("\(r.painScore)/10").fontWeight(.semibold).foregroundStyle(Theme.ink))")
                        .font(.subheadline)
                    VerdictTag(verdict: r.verdict(threshold: model.threshold))
                    Text(r.date.dayLabel).font(.footnote).foregroundStyle(Theme.ink3)
                } else if model.readingsLoaded {
                    Text("Not scanned yet").font(.subheadline).foregroundStyle(Theme.ink3)
                } else {
                    Skeleton(width: 72)
                    Skeleton(width: 104, height: 32, radius: 16)
                }
            }
            .padding(12)
        }
        .frame(maxWidth: .infinity, alignment: .topLeading)
        .cardGround()
        .accessibilityElement(children: .combine)
    }
}

struct AddTile: View {
    var body: some View {
        VStack(spacing: 12) {
            Image(systemName: "plus").font(.title3.weight(.semibold)).foregroundStyle(.white)
                .frame(width: 48, height: 48).background(Theme.ink, in: Circle())
            Text("Add a cat").font(.headline).foregroundStyle(Theme.ink)
        }
        .frame(maxWidth: .infinity, minHeight: 176)
        .background(Theme.sunk, in: RoundedRectangle(cornerRadius: Theme.cardRadius))
    }
}

/// Where the reading happens, as one slim card.
struct BrainTile: View {
    let onDevice: Bool
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            HStack(spacing: 12) {
                Image(systemName: onDevice ? "iphone" : "cloud").font(.title3).foregroundStyle(Theme.ink)
                    .frame(width: 48, height: 48).background(Theme.sky, in: Circle())
                VStack(alignment: .leading, spacing: 4) {
                    Text(onDevice ? "Notes written on iPhone first" : "Notes use cloud AI").font(.headline).foregroundStyle(Theme.ink)
                        .multilineTextAlignment(.leading)
                    Text("TwoBrain").font(.subheadline).foregroundStyle(Theme.ink3)
                }
                Spacer(minLength: 0)
                Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Theme.ink3)
            }
            .card(padding: 12)
        }
        .buttonStyle(SinkStyle())
    }
}

struct StartProblem: View {
    @EnvironmentObject var model: AppModel
    let text: String
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Label("Not connected", systemImage: "wifi.slash").font(.headline).foregroundStyle(Theme.ink)
            Text(text).foregroundStyle(Theme.ink2)
            Button("Try again") { Task { await model.start() } }.buttonStyle(PrimaryButtonStyle())
        }
        .card(padding: 20)
    }
}

/// The outline of Home while it starts.
struct HomeSkeleton: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 24) {
            Skeleton(height: 152, radius: Theme.heroRadius).padding(.top, 16)
            HStack(spacing: 8) { ForEach(0..<3, id: \.self) { _ in Skeleton(width: 96, height: 44, radius: 24) } }
            HStack(alignment: .top, spacing: 12) {
                Skeleton(height: 256, radius: Theme.cardRadius)
                Skeleton(height: 288, radius: Theme.cardRadius)
            }
        }
        .accessibilityElement()
        .accessibilityLabel("Loading")
    }
}

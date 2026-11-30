import SwiftUI

/// The tabs, and the two pages that open over them: a scan, and adding a cat.
struct RootView: View {
    @EnvironmentObject var model: AppModel

    /// A cat's page has its own button at the foot, so the tab bar steps aside.
    private var barHidden: Bool { model.tab == .home && !model.homePath.isEmpty }

    var body: some View {
        TabView(selection: $model.tab) {
            Tab(value: AppTab.home) { HomeView().toolbarVisibility(.hidden, for: .tabBar) }
            Tab(value: AppTab.scan) { ScanView().toolbarVisibility(.hidden, for: .tabBar) }
            Tab(value: AppTab.history) { HistoryView().toolbarVisibility(.hidden, for: .tabBar) }
            Tab(value: AppTab.learn) { LearnView().toolbarVisibility(.hidden, for: .tabBar) }
        }
        .overlay(alignment: .bottom) {
            if !barHidden { TabBar().transition(.opacity) }
        }
        .animation(Theme.quick, value: barHidden)
        .tint(Theme.accent)
        .fontDesign(.rounded)
        .preferredColorScheme(.light) // one light look
        .sensoryFeedback(.selection, trigger: model.tab)
        .fullScreenCover(isPresented: $model.scanning) { ScanFlowView() }
        .sheet(item: $model.draft) { draft in AddCatView(draft: draft) }
    }
}

/// A white capsule; the tab you are on is an orange one with its name.
struct TabBar: View {
    @EnvironmentObject var model: AppModel
    @Namespace private var space

    private func look(_ t: AppTab) -> (name: String, icon: String) {
        switch t {
        case .home: ("Home", "house.fill")
        case .scan: ("Scan", "camera.viewfinder")
        case .history: ("History", "clock")
        case .learn: ("Learn", "book")
        }
    }

    var body: some View {
        HStack(spacing: 4) {
            ForEach(AppTab.allCases, id: \.self) { t in
                let on = model.tab == t
                Button {
                    if on, t == .home { model.homePath = [] }
                    withAnimation(Theme.quick) { model.tab = t }
                } label: {
                    HStack(spacing: 8) {
                        Image(systemName: look(t).icon).font(.title3)
                        if on { Text(look(t).name).font(.headline).lineLimit(1).fixedSize() }
                    }
                    .foregroundStyle(on ? .white : Theme.ink)
                    .padding(.horizontal, on ? 24 : 0)
                    .frame(minWidth: 56, minHeight: 56)
                    .background {
                        if on { Capsule().fill(Theme.accent).matchedGeometryEffect(id: "on", in: space) }
                    }
                    .contentShape(Capsule())
                }
                .buttonStyle(SinkStyle(scale: 0.96))
                .accessibilityLabel(look(t).name)
                .accessibilityAddTraits(on ? .isSelected : [])
            }
        }
        .padding(8)
        .background(Theme.paper, in: Capsule())
        .shadow(color: Theme.ink.opacity(0.10), radius: 16, y: 8)
        .dynamicTypeSize(...DynamicTypeSize.xxLarge)
    }
}

/// Said wherever made-up data is on screen.
struct SampleNote: View {
    var icon = true
    var body: some View {
        HStack(spacing: 8) {
            if icon { Image(systemName: "theatermasks") }
            Text("Sample data")
        }
            .font(.footnote.weight(.semibold))
            .lineLimit(1).fixedSize()
            .foregroundStyle(Theme.sign)
            .padding(.horizontal, 12).padding(.vertical, 8)
            .background(Theme.signTint, in: Capsule())
            .accessibilityElement(children: .combine)
            .accessibilityHint("These cats and readings are made up")
    }
}

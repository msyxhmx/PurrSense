import SwiftUI

// MARK: - Cards

extension View {
    func card(padding: CGFloat = 16) -> some View {
        self.padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .cardGround()
    }

    func cardGround() -> some View {
        background(Theme.paper, in: RoundedRectangle(cornerRadius: Theme.cardRadius))
            .clipShape(RoundedRectangle(cornerRadius: Theme.cardRadius))
    }

    /// Keeps a scrolling page from showing through under the clock.
    func statusBarCover() -> some View {
        overlay(alignment: .top) {
            Color.clear.frame(height: 0).frame(maxWidth: .infinity)
                .background(Theme.page, ignoresSafeAreaEdges: .top)
        }
    }

    /// The padding around a page's column.
    func pageColumn() -> some View {
        padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 112) // clear of the tab bar
            .frame(maxWidth: 720).frame(maxWidth: .infinity)
    }
}

/// A card that sinks a little under the finger, instead of fading.
struct SinkStyle: ButtonStyle {
    var scale: CGFloat = 0.98
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .contentShape(Rectangle())
            .scaleEffect(configuration.isPressed ? scale : 1)
            .animation(Theme.quick, value: configuration.isPressed)
    }
}

// MARK: - Buttons

/// The one main action on a screen: a full orange capsule.
struct PrimaryButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var enabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline).foregroundStyle(.white)
            .frame(maxWidth: .infinity, minHeight: 56)
            .background(enabled ? Theme.accent : Theme.lineStrong, in: Capsule())
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(Theme.quick, value: configuration.isPressed)
    }
}

struct QuietButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var enabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline).foregroundStyle(Theme.ink)
            .frame(maxWidth: .infinity, minHeight: 56)
            .background(Theme.paper, in: Capsule())
            .overlay(Capsule().strokeBorder(Theme.line))
            .opacity(enabled ? 1 : 0.45)
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(Theme.quick, value: configuration.isPressed)
    }
}

/// A round white button, at the top of a page.
struct RoundIcon: View {
    let icon: String
    var dot = false
    var body: some View {
        Image(systemName: icon).font(.body.weight(.medium)).foregroundStyle(Theme.ink)
            .frame(width: 48, height: 48)
            .background(Theme.paper, in: Circle())
            .overlay(alignment: .topTrailing) {
                if dot { Circle().fill(Theme.pain).frame(width: 12, height: 12).overlay(Circle().strokeBorder(Theme.page, lineWidth: 2)) }
            }
    }
}

/// The small black capsule on a banner. Part of a bigger tappable card.
struct BlackPill: View {
    let label: String
    var body: some View {
        Text(label).font(.subheadline.weight(.semibold)).foregroundStyle(.white)
            .padding(.horizontal, 20).frame(minHeight: 44)
            .background(Theme.ink, in: Capsule())
    }
}

struct Chip: View {
    let label: String
    let on: Bool
    /// White on the page, grey on a white sheet.
    var ground: Color = Theme.paper
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            Text(label)
                .font(.subheadline.weight(.medium))
                .foregroundStyle(on ? .white : Theme.ink)
                .padding(.horizontal, 20)
                .frame(minHeight: 44)
                .background(on ? Theme.ink : ground, in: Capsule())
        }
        .buttonStyle(SinkStyle(scale: 0.97))
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}

/// A small fact: an icon and a word or two in a white capsule.
struct Fact: View {
    let icon: String
    let text: String
    var color: Color = Theme.ink
    var outlined = false
    var body: some View {
        HStack(spacing: 8) {
            Image(systemName: icon).foregroundStyle(color)
            Text(text).foregroundStyle(Theme.ink)
        }
            .font(.subheadline)
            .accessibilityElement(children: .combine)
            .padding(.horizontal, 12).padding(.vertical, 8)
            .background(Theme.paper, in: Capsule())
            .overlay { if outlined { Capsule().strokeBorder(Theme.line) } }
    }
}

/// Puts facts on as many lines as they need.
struct Flow: Layout {
    var spacing: CGFloat = 8

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let p = place(subviews, width: proposal.width ?? .infinity)
        return CGSize(width: proposal.width ?? p.width, height: p.height)
    }
    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        for (view, point) in zip(subviews, place(subviews, width: bounds.width).points) {
            view.place(at: CGPoint(x: bounds.minX + point.x, y: bounds.minY + point.y),
                       proposal: ProposedViewSize(width: bounds.width, height: nil))
        }
    }
    private func place(_ views: Subviews, width: CGFloat) -> (points: [CGPoint], width: CGFloat, height: CGFloat) {
        var x: CGFloat = 0, y: CGFloat = 0, row: CGFloat = 0, widest: CGFloat = 0
        var points: [CGPoint] = []
        for v in views {
            let s = v.sizeThatFits(ProposedViewSize(width: width, height: nil))
            if x > 0, x + s.width > width { x = 0; y += row + spacing; row = 0 }
            points.append(CGPoint(x: x, y: y))
            x += s.width + spacing
            row = max(row, s.height)
            widest = max(widest, x - spacing)
        }
        return (points, widest, y + row)
    }
}

/// White sparkles and paw prints around a cat, on a pastel ground.
struct Sparkles: View {
    /// Off around a cat that may be in pain: the mood would be wrong.
    var on = true
    private let marks: [(icon: String, x: CGFloat, y: CGFloat, size: CGFloat, turn: Double)] = [
        ("sparkle", 0.10, 0.34, 16, 0), ("pawprint", 0.16, 0.58, 24, -20), ("sparkle", 0.08, 0.80, 24, 0),
        ("sparkle", 0.90, 0.24, 20, 0), ("pawprint", 0.88, 0.46, 24, 16), ("sparkle", 0.92, 0.72, 16, 0),
    ]
    var body: some View {
        GeometryReader { g in
            ForEach(on ? Array(marks.indices) : [], id: \.self) { i in
                let m = marks[i]
                Image(systemName: m.icon).font(.system(size: m.size)).foregroundStyle(.white.opacity(0.9))
                    .rotationEffect(.degrees(m.turn))
                    .position(x: g.size.width * m.x, y: g.size.height * m.y)
            }
        }
        .accessibilityHidden(true)
    }
}

/// A page with a full colour top and a white sheet drawn up over it.
struct SheetPage<Hero: View, Sheet: View>: View {
    let color: Color
    var heroHeight: CGFloat = 400
    @ViewBuilder let hero: Hero
    @ViewBuilder let sheet: Sheet

    var body: some View {
        ScrollView {
            VStack(spacing: 0) {
                hero.frame(maxWidth: .infinity).frame(height: heroHeight)
                VStack(alignment: .leading, spacing: 24) { sheet }
                    .padding(.horizontal, 20).padding(.top, 28).padding(.bottom, 32)
                    .frame(maxWidth: 720, alignment: .leading)
                    .frame(maxWidth: .infinity)
                    .background(Theme.paper, in: UnevenRoundedRectangle(topLeadingRadius: Theme.sheetRadius,
                                                                        topTrailingRadius: Theme.sheetRadius))
                    .padding(.top, -Theme.sheetRadius)
            }
        }
        .ignoresSafeArea(edges: .top)
        .background { VStack(spacing: 0) { color; Theme.paper }.ignoresSafeArea() }
    }
}

/// The main button at the foot of a sheet, with the page fading out behind it.
struct FootButton: View {
    let title: String
    let action: () -> Void
    var body: some View {
        Button(title, action: action).buttonStyle(PrimaryButtonStyle())
            .padding(.horizontal, 20).padding(.top, 20).padding(.bottom, 8)
            .background {
                LinearGradient(colors: [Theme.paper.opacity(0), Theme.paper, Theme.paper], startPoint: .top, endPoint: .bottom)
                    .ignoresSafeArea(edges: .bottom)
            }
    }
}

/// The grey box of facts on a sheet.
struct FactBox<Content: View>: View {
    let title: String
    @ViewBuilder let content: Content
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title).font(.subheadline.weight(.medium)).foregroundStyle(Theme.ink)
            Flow { content }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Theme.surface, in: RoundedRectangle(cornerRadius: Theme.cardRadius))
    }
}

// MARK: - Text

struct PageTitle<Trailing: View>: View {
    let title: String
    @ViewBuilder var trailing: Trailing
    var body: some View {
        HStack {
            Text(title).font(.page).tracking(-0.6).foregroundStyle(Theme.ink)
                .accessibilityAddTraits(.isHeader)
            Spacer()
            trailing
        }
        .frame(minHeight: 44)
    }
}

struct SectionTitle<Trailing: View>: View {
    let title: String
    @ViewBuilder var trailing: Trailing
    var body: some View {
        HStack(alignment: .firstTextBaseline) {
            Text(title).font(.section).tracking(-0.4).foregroundStyle(Theme.ink)
                .accessibilityAddTraits(.isHeader)
            Spacer()
            trailing
        }
    }
}

extension SectionTitle where Trailing == EmptyView {
    init(title: String) { self.init(title: title) { EmptyView() } }
}

/// The verdict as a small square tag: icon, word and colour together, never colour alone.
struct VerdictTag: View {
    let verdict: Verdict
    var body: some View {
        Label(verdict.short, systemImage: verdict.icon)
            .font(.footnote.weight(.semibold))
            .foregroundStyle(verdict.color)
            .padding(.horizontal, 12).padding(.vertical, 8)
            .background(verdict.tint, in: Capsule())
    }
}

enum MoodLook {
    static func icon(_ mood: String) -> String {
        mood == "positive" ? "face.smiling" : mood == "negative" ? "cloud.rain" : "minus.circle"
    }
}

// MARK: - Loading

/// A soft block where content will be, gently pulsing (no spinners). Still under Reduce Motion.
struct Skeleton: View {
    var width: CGFloat?
    var height: CGFloat = 16
    var radius: CGFloat = 8
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var dim = false

    var body: some View {
        RoundedRectangle(cornerRadius: radius)
            .fill(Theme.skeleton)
            .frame(width: width, height: height)
            .frame(maxWidth: width == nil ? .infinity : nil, alignment: .leading)
            .opacity(dim ? 0.4 : 1)
            .onAppear {
                guard !reduceMotion else { return }
                withAnimation(.easeInOut(duration: 0.85).repeatForever(autoreverses: true)) { dim = true }
            }
            .accessibilityHidden(true)
    }
}

struct SkeletonLines: View {
    var lines = 2
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            ForEach(0..<lines, id: \.self) { i in
                Skeleton(height: 16)
                    .padding(.trailing, i == lines - 1 ? 96 : 0)
            }
        }
    }
}

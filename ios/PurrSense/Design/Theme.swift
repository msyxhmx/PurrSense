import SwiftUI

/// The PurrSense look: a pale page, white cards, one flat pastel per cat, and an orange for the one
/// main action. Green, amber and red are kept for what a reading says.
enum Theme {
    static let page = Color(hex: 0xF6F5F8)
    static let paper = Color(hex: 0xFFFFFF)
    static let surface = Color(hex: 0xF5F4F8)
    static let sunk = Color(hex: 0xEBE9EF)
    static let skeleton = Color(hex: 0xE4E1E8)
    static let ink = Color(hex: 0x1C181C)
    static let ink2 = Color(hex: 0x4E484E)
    static let ink3 = Color(hex: 0x6B656C)
    static let line = Color(hex: 0xE9E6EC)
    static let lineStrong = Color(hex: 0xCFCAD4)
    /// A little deeper than a candy orange, so white words on it pass 4.5:1.
    static let accent = Color(hex: 0xCA4A17)
    static let calm = Color(hex: 0x2F6B4F)
    static let calmTint = Color(hex: 0xDDEBE2)
    static let pain = Color(hex: 0xA8231C)
    static let painTint = Color(hex: 0xFADEDB)
    static let sign = Color(hex: 0x7A5200)
    static let signTint = Color(hex: 0xFAEBCB)

    static let pink = Color(hex: 0xEBB9C3)
    static let lilac = Color(hex: 0xD4CCF0)
    static let sage = Color(hex: 0xD2E0CA)
    static let peach = Color(hex: 0xF6DFBE)
    static let sky = Color(hex: 0xC9DEEC)
    static let stone = Color(hex: 0xE5DCD5)
    /// One per cat, in the order the cats were added, so a cat keeps its colour everywhere.
    static let pastels = [lilac, sage, peach, sky, stone, pink]

    static let cardRadius: CGFloat = 20
    static let heroRadius: CGFloat = 24
    static let sheetRadius: CGFloat = 32
    /// Every animation is about this long, so the app never feels slow.
    static let quick = Animation.timingCurve(0.2, 0, 0, 1, duration: 0.2)
}

extension Color {
    init(hex: UInt32) {
        self.init(.sRGB, red: Double((hex >> 16) & 255) / 255, green: Double((hex >> 8) & 255) / 255,
                  blue: Double(hex & 255) / 255)
    }
}

extension Font {
    /// Page titles.
    static let page = Font.system(.title, weight: .semibold)
    static let section = Font.system(.title3, weight: .semibold)
    static let cardTitle = Font.system(.headline, weight: .semibold)
    static let hero = Font.system(.title, weight: .semibold)
}

/// What a reading says. Visible signs alone are not a pain score, and one high photo is not yet pain.
enum Verdict {
    case calm, signs, unsure, pain

    init(painScore: Int, threshold: Int, signs: [String], check: PhotoCheck) {
        if painScore >= threshold { self = check == .agree ? .pain : .unsure }
        else if check == .disagree { self = .unsure }
        else { self = signs.isEmpty ? .calm : .signs }
    }
    var title: String {
        switch self {
        case .calm: "No strong pain signs"
        case .signs: "Something to check"
        case .unsure: "Not confirmed"
        case .pain: "Possible pain"
        }
    }
    var short: String {
        switch self {
        case .calm: "Looks fine"
        case .signs: "Check signs"
        case .unsure: "Not confirmed"
        case .pain: "Possible pain"
        }
    }
    var icon: String {
        switch self {
        case .calm: "checkmark"
        case .signs: "eye"
        case .unsure: "questionmark"
        case .pain: "exclamationmark.triangle.fill"
        }
    }
    var color: Color {
        switch self {
        case .calm: Theme.calm
        case .signs, .unsure: Theme.sign
        case .pain: Theme.pain
        }
    }
    var tint: Color {
        switch self {
        case .calm: Theme.calmTint
        case .signs, .unsure: Theme.signTint
        case .pain: Theme.painTint
        }
    }
    /// The flat colour behind a result.
    var pastel: Color {
        switch self {
        case .calm: Theme.sage
        case .signs, .unsure: Theme.peach
        case .pain: Theme.pink
        }
    }
}

extension Reading {
    func verdict(threshold: Int) -> Verdict { Verdict(painScore: painScore, threshold: threshold, signs: signs, check: check) }
    var date: Date { Date(timeIntervalSince1970: createdAt / 1000) }
}

extension Date {
    /// "Today", "Yesterday" or "Thu 26 Nov".
    var dayLabel: String {
        let cal = Calendar.current
        if cal.isDateInToday(self) { return "Today" }
        if cal.isDateInYesterday(self) { return "Yesterday" }
        return formatted(.dateTime.weekday(.abbreviated).day().month(.abbreviated))
    }
}

extension String {
    var sentenceCased: String { prefix(1).uppercased() + dropFirst() }
    var spacedOut: String { replacingOccurrences(of: "_", with: " ") }
}

import SwiftUI

/// What runs where, and what leaves the phone.
struct SettingsView: View {
    @EnvironmentObject var model: AppModel
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    SectionTitle(title: "TwoBrain")
                    VStack(spacing: 0) {
                        row("iphone", "Finding and recognising the cat", "On this iPhone")
                        Divider().overlay(Theme.line)
                        row("cloud", "Reading the face", "Cloud, cat crop only")
                        Divider().overlay(Theme.line)
                        row(model.onDeviceReady ? "iphone" : "cloud", "Notes and trends",
                            model.onDeviceReady ? "On this iPhone, cloud if needed" : "Cloud")
                        Divider().overlay(Theme.line)
                        row("cloud", "Deep Check", "Cloud, for a high score or visible signs")
                    }
                    .cardGround()
                    if !model.onDeviceReady {
                        Text("Apple Intelligence: \(model.onDeviceStatus)").font(.footnote).foregroundStyle(Theme.ink3)
                    }
                    SectionTitle(title: "Privacy")
                    VStack(spacing: 0) {
                        row("lock.iphone", "Cat photos", "Stored on this iPhone only")
                        Divider().overlay(Theme.line)
                        row("list.bullet.rectangle", "Readings", "Saved to your own account")
                    }
                    .cardGround()
                    if !model.isSample {
                        VStack(alignment: .leading, spacing: 8) {
                            Button("Try sample data") { model.useSampleData(); dismiss() }.buttonStyle(QuietButtonStyle())
                            Text("Made-up cats and readings, to look around without scanning. Open the app again to go back.")
                                .font(.footnote).foregroundStyle(Theme.ink3)
                        }
                    }
                    if model.isSample {
                        VStack(alignment: .leading, spacing: 8) {
                            SampleNote()
                            // Sample mode also starts with `-sample` when the Firebase config is present, so no reason is given.
                            Text("These cats and readings are made up. The photos are other cats, free to reuse, from Wikimedia Commons.")
                                .font(.subheadline).foregroundStyle(Theme.ink2)
                        }
                    }
                    Disclaimer()
                }
                .pageColumn()
            }
            .background(Theme.page)
            .navigationTitle("Settings")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
        }
        .tint(Theme.accent)
        .fontDesign(.rounded)
        .preferredColorScheme(.light)
    }

    private func row(_ icon: String, _ title: String, _ value: String) -> some View {
        HStack(spacing: 12) {
            Image(systemName: icon).font(.title3).foregroundStyle(icon == "cloud" ? Theme.accent : Theme.calm).frame(width: 32)
            VStack(alignment: .leading, spacing: 4) {
                Text(title).font(.headline).foregroundStyle(Theme.ink)
                Text(value).font(.subheadline).foregroundStyle(Theme.ink3)
            }
            Spacer(minLength: 0)
        }
        .padding(16)
        .accessibilityElement(children: .combine)
    }
}

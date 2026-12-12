import SwiftUI
import WidgetKit
import AppKit

struct SettingsView: View {
    @State private var baseURL: String = CloverWidgetStore.shared.baseURL
    @State private var token: String = CloverWidgetStore.shared.widgetToken
    @State private var openInDesktopApp: Bool = CloverWidgetStore.shared.openInDesktopApp
    @State private var showToken: Bool = false
    @State private var isTesting: Bool = false
    @State private var statusMessage: String? = nil
    @State private var isError: Bool = false
    @State private var previewSummary: CloverWidgetSummary? = CloverWidgetStore.shared.loadCachedSummary()

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                // Header
                HStack(spacing: 12) {
                    ZStack {
                        RoundedRectangle(cornerRadius: 12)
                            .fill(Color(red: 0.059, green: 0.463, blue: 0.431))
                            .frame(width: 42, height: 42)
                        Image(systemName: "leaf.fill")
                            .font(.system(size: 19, weight: .semibold))
                            .foregroundStyle(.white)
                    }
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Clover Desktop Widget")
                            .font(.title3.bold())
                        Text("Configure your read-only Clover connection for macOS Notification Center & Desktop widgets.")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                }

                Divider()

                // Connection Form
                VStack(alignment: .leading, spacing: 12) {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("CLOVER BASE URL")
                            .font(.system(size: 10, weight: .bold))
                            .foregroundStyle(.secondary)
                        TextField("https://studio.crmarx.com", text: $baseURL)
                            .textFieldStyle(.roundedBorder)
                            .font(.system(.body, design: .monospaced))
                    }

                    VStack(alignment: .leading, spacing: 4) {
                        HStack {
                            Text("READ-ONLY WIDGET TOKEN")
                                .font(.system(size: 10, weight: .bold))
                                .foregroundStyle(.secondary)
                            Spacer()
                            Button(showToken ? "Hide" : "Reveal") {
                                showToken.toggle()
                            }
                            .buttonStyle(.link)
                            .font(.caption)
                        }

                        Group {
                            if showToken {
                                TextField("clv_w_...", text: $token)
                            } else {
                                SecureField("clv_w_...", text: $token)
                            }
                        }
                        .textFieldStyle(.roundedBorder)
                        .font(.system(.body, design: .monospaced))

                        Text("Generate this token in Clover → Settings → Integrations → macOS Desktop Widget. Stored securely in macOS Keychain.")
                            .font(.caption2)
                            .foregroundStyle(.secondary)
                    }

                    VStack(alignment: .leading, spacing: 5) {
                        Text("OPEN WIDGET LINKS IN")
                            .font(.system(size: 10, weight: .bold))
                            .foregroundStyle(.secondary)
                        Picker("Open widget links in", selection: $openInDesktopApp) {
                            Text("Clover Desktop App (clover://)").tag(true)
                            Text("Default Web Browser").tag(false)
                        }
                        .pickerStyle(.segmented)
                        .labelsHidden()
                        .onChange(of: openInDesktopApp) { _, newValue in
                            CloverWidgetStore.shared.openInDesktopApp = newValue
                            WidgetCenter.shared.reloadAllTimelines()
                        }
                    }
                }
                .padding(14)
                .background(Color(nsColor: .controlBackgroundColor), in: RoundedRectangle(cornerRadius: 12))
                .overlay(
                    RoundedRectangle(cornerRadius: 12)
                        .stroke(Color(nsColor: .separatorColor), lineWidth: 0.6)
                )

                // Status feedback
                if let msg = statusMessage {
                    HStack(spacing: 8) {
                        Image(systemName: isError ? "exclamationmark.triangle.fill" : "checkmark.circle.fill")
                            .foregroundStyle(isError ? .red : .green)
                        Text(msg)
                            .font(.caption.weight(.medium))
                            .foregroundStyle(isError ? .red : .primary)
                        Spacer()
                    }
                    .padding(10)
                    .background(
                        (isError ? Color.red.opacity(0.1) : Color.green.opacity(0.1)),
                        in: RoundedRectangle(cornerRadius: 8)
                    )
                }

                // Actions
                HStack(spacing: 10) {
                    Button {
                        Task { await saveAndTestConnection() }
                    } label: {
                        HStack(spacing: 6) {
                            if isTesting {
                                ProgressView()
                                    .controlSize(.small)
                            } else {
                                Image(systemName: "arrow.triangle.2.circlepath")
                            }
                            Text(isTesting ? "Syncing..." : "Save, Test & Refresh Widget")
                        }
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(Color(red: 0.059, green: 0.463, blue: 0.431))
                    .disabled(isTesting || baseURL.trimmingCharacters(in: .whitespaces).isEmpty || token.trimmingCharacters(in: .whitespaces).isEmpty)

                    Button("Reload Timelines") {
                        WidgetCenter.shared.reloadAllTimelines()
                        statusMessage = "Requested WidgetKit timeline refresh."
                        isError = false
                    }
                    .buttonStyle(.bordered)

                    Spacer()

                    Button("Open Clover") {
                        let primary = CloverFormatters.resolveDeepLink(
                            baseURL: baseURL,
                            path: "/dashboard",
                            preferDesktopApp: openInDesktopApp
                        )
                        if !NSWorkspace.shared.open(primary) && openInDesktopApp {
                            let fallback = CloverFormatters.resolveDeepLink(
                                baseURL: baseURL,
                                path: "/dashboard",
                                preferDesktopApp: false
                            )
                            NSWorkspace.shared.open(fallback)
                        }
                    }
                    .buttonStyle(.link)
                }

                // Live Snapshot Preview
                if let summary = previewSummary {
                    VStack(alignment: .leading, spacing: 10) {
                        HStack {
                            Text("LAST SYNCED SNAPSHOT")
                                .font(.system(size: 10, weight: .bold))
                                .foregroundStyle(.secondary)
                            Spacer()
                            Text(summary.studioName)
                                .font(.caption.bold())
                        }

                        HStack(spacing: 10) {
                            SummaryStatTile(
                                title: "Pending Inquiries",
                                count: summary.pendingInquiries.totalCount,
                                icon: "tray.full.fill",
                                tint: Color(red: 0.059, green: 0.463, blue: 0.431)
                            )
                            SummaryStatTile(
                                title: "Upcoming Events",
                                count: summary.calendar.upcomingCount,
                                icon: "calendar",
                                tint: .indigo
                            )
                            SummaryStatTile(
                                title: "Notifications",
                                count: summary.notifications.unreadCount,
                                icon: "bell.fill",
                                tint: .orange
                            )
                        }
                    }
                    .padding(14)
                    .background(Color(nsColor: .controlBackgroundColor), in: RoundedRectangle(cornerRadius: 12))
                    .overlay(
                        RoundedRectangle(cornerRadius: 12)
                            .stroke(Color(nsColor: .separatorColor), lineWidth: 0.6)
                    )
                }

                // Quick macOS Install Guide
                VStack(alignment: .leading, spacing: 4) {
                    Text("Adding to your Mac Desktop")
                        .font(.caption.bold())
                    Text("Right-click your macOS desktop → Edit Widgets… → search for \"Clover Studio\" and pick Medium or Large.")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            }
            .padding(22)
        }
        .background(Color(nsColor: .windowBackgroundColor))
    }

    @MainActor
    private func saveAndTestConnection() async {
        isTesting = true
        statusMessage = nil
        isError = false

        let store = CloverWidgetStore.shared
        store.baseURL = baseURL
        store.widgetToken = token
        store.openInDesktopApp = openInDesktopApp

        do {
            let summary = try await CloverAPIClient.shared.fetchSummary()
            previewSummary = summary
            WidgetCenter.shared.reloadAllTimelines()
            statusMessage = "Connected to \(summary.studioName)! Widget timeline refreshed."
            isError = false
        } catch {
            statusMessage = error.localizedDescription
            isError = true
        }

        isTesting = false
    }
}

private struct SummaryStatTile: View {
    let title: String
    let count: Int
    let icon: String
    let tint: Color

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 4) {
                Image(systemName: icon)
                    .font(.caption2)
                    .foregroundStyle(tint)
                Text(title)
                    .font(.caption2)
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
            }
            Text("\(count)")
                .font(.title2.bold())
                .monospacedDigit()
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(10)
        .background(Color(nsColor: .windowBackgroundColor), in: RoundedRectangle(cornerRadius: 8))
    }
}

import SwiftUI
import WidgetKit

// MARK: - Clover Editorial Palette

private enum CloverTheme {
    static let canvas = Color(red: 0.980, green: 0.976, blue: 0.965)       // #FAF9F6
    static let surface = Color.white
    static let border = Color(red: 0.902, green: 0.890, blue: 0.863)       // #E6E3DC
    static let ink = Color(red: 0.110, green: 0.114, blue: 0.133)          // #1C1D22
    static let muted = Color(red: 0.420, green: 0.431, blue: 0.463)        // #6B6E76
    static let subtle = Color(red: 0.560, green: 0.573, blue: 0.604)
    static let teal = Color(red: 0.059, green: 0.463, blue: 0.431)         // #0F766E
    static let tealSoft = Color(red: 0.933, green: 0.969, blue: 0.957)
    static let amber = Color(red: 0.851, green: 0.467, blue: 0.024)
    static let amberSoft = Color(red: 0.996, green: 0.953, blue: 0.878)
    static let red = Color(red: 0.863, green: 0.149, blue: 0.149)
    static let indigo = Color(red: 0.310, green: 0.275, blue: 0.898)
}

// MARK: - Root Entry View

struct CloverWidgetEntryView: View {
    @Environment(\.widgetFamily) private var family
    let entry: CloverWidgetEntry

    var body: some View {
        Group {
            switch entry.state {
            case .unconfigured:
                UnconfiguredWidgetView()
            case .unauthorized(let cached):
                if let cached = cached {
                    contentView(summary: cached, statusBanner: "Token expired — update in app")
                } else {
                    ErrorWidgetView(
                        icon: "key.slash",
                        title: "Widget Token Expired",
                        subtitle: "Generate a fresh token in Clover Settings > Integrations and paste it into the Clover Widget app."
                    )
                }
            case .error(let message, let cached):
                if let cached = cached {
                    contentView(summary: cached, statusBanner: "Offline • Cached")
                } else {
                    ErrorWidgetView(
                        icon: "wifi.exclamationmark",
                        title: "Unable to Refresh",
                        subtitle: message
                    )
                }
            case .ready(let summary, let isStale):
                contentView(summary: summary, statusBanner: isStale ? "Offline • Cached" : nil)
            }
        }
        .containerBackground(for: .widget) {
            CloverTheme.canvas
        }
        .widgetURL(CloverFormatters.resolveDeepLink(baseURL: entry.baseURL, path: "/dashboard"))
    }

    @ViewBuilder
    private func contentView(summary: CloverWidgetSummary, statusBanner: String?) -> some View {
        switch family {
        case .systemLarge:
            LargeCloverWidgetView(
                summary: summary,
                baseURL: entry.baseURL,
                statusBanner: statusBanner
            )
        default:
            MediumCloverWidgetView(
                summary: summary,
                baseURL: entry.baseURL,
                statusBanner: statusBanner
            )
        }
    }
}

// MARK: - Medium Widget (.systemMedium)

private struct MediumCloverWidgetView: View {
    let summary: CloverWidgetSummary
    let baseURL: String
    let statusBanner: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            // Top bar
            HStack(spacing: 6) {
                Circle()
                    .fill(CloverTheme.teal)
                    .frame(width: 7, height: 7)
                Text(summary.studioName)
                    .font(.system(size: 11, weight: .bold))
                    .foregroundStyle(CloverTheme.ink)
                    .lineLimit(1)
                    .truncationMode(.tail)

                Spacer(minLength: 4)

                if let banner = statusBanner {
                    Text(banner)
                        .font(.system(size: 9, weight: .semibold))
                        .foregroundStyle(CloverTheme.amber)
                        .padding(.horizontal, 6)
                        .padding(.vertical, 2)
                        .background(CloverTheme.amberSoft, in: Capsule())
                        .lineLimit(1)
                } else {
                    Text(CloverFormatters.relativeTime(summary.generatedAt))
                        .font(.system(size: 9, weight: .medium))
                        .foregroundStyle(CloverTheme.subtle)
                }
            }

            // Two balanced columns
            HStack(alignment: .top, spacing: 10) {
                // Left: Pending Inquiries
                VStack(alignment: .leading, spacing: 5) {
                    Link(destination: CloverFormatters.resolveDeepLink(baseURL: baseURL, path: summary.pendingInquiries.deepLink)) {
                        HStack(spacing: 4) {
                            Text("INQUIRIES")
                                .font(.system(size: 9, weight: .bold))
                                .tracking(0.6)
                                .foregroundStyle(CloverTheme.muted)
                            Spacer(minLength: 2)
                            Text("\(summary.pendingInquiries.totalCount)")
                                .font(.system(size: 10, weight: .bold))
                                .foregroundStyle(summary.pendingInquiries.totalCount > 0 ? CloverTheme.teal : CloverTheme.muted)
                                .padding(.horizontal, 6)
                                .padding(.vertical, 1)
                                .background(
                                    (summary.pendingInquiries.totalCount > 0 ? CloverTheme.tealSoft : CloverTheme.border.opacity(0.45)),
                                    in: Capsule()
                                )
                        }
                    }

                    if summary.pendingInquiries.items.isEmpty {
                        CompactEmptyHint(text: "No pending leads")
                    } else {
                        ForEach(summary.pendingInquiries.items.prefix(2)) { item in
                            Link(destination: CloverFormatters.resolveDeepLink(baseURL: baseURL, path: item.deepLink)) {
                                VStack(alignment: .leading, spacing: 1.5) {
                                    Text(item.clientName)
                                        .font(.system(size: 11, weight: .semibold))
                                        .foregroundStyle(CloverTheme.ink)
                                        .lineLimit(1)
                                        .truncationMode(.tail)
                                    HStack(spacing: 4) {
                                        Text(item.inquiryType)
                                            .font(.system(size: 9.5, weight: .medium))
                                            .foregroundStyle(CloverTheme.muted)
                                            .lineLimit(1)
                                            .truncationMode(.tail)
                                        if let dateStr = CloverFormatters.formatShortDate(item.eventDate) {
                                            Text("• \(dateStr)")
                                                .font(.system(size: 9.5))
                                                .foregroundStyle(CloverTheme.subtle)
                                                .lineLimit(1)
                                        }
                                    }
                                }
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .padding(.horizontal, 7)
                                .padding(.vertical, 5)
                                .background(CloverTheme.surface, in: RoundedRectangle(cornerRadius: 7))
                                .overlay(
                                    RoundedRectangle(cornerRadius: 7)
                                        .stroke(CloverTheme.border, lineWidth: 0.75)
                                )
                            }
                        }
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)

                // Right: Calendar + Latest Notification
                VStack(alignment: .leading, spacing: 6) {
                    // Calendar snippet
                    Link(destination: CloverFormatters.resolveDeepLink(baseURL: baseURL, path: summary.calendar.deepLink)) {
                        HStack(spacing: 4) {
                            Image(systemName: "calendar")
                                .font(.system(size: 9, weight: .semibold))
                                .foregroundStyle(CloverTheme.teal)
                            Text("UPCOMING")
                                .font(.system(size: 9, weight: .bold))
                                .tracking(0.6)
                                .foregroundStyle(CloverTheme.muted)
                            Spacer(minLength: 2)
                            Text("\(summary.calendar.upcomingCount)")
                                .font(.system(size: 9.5, weight: .bold))
                                .foregroundStyle(CloverTheme.muted)
                        }
                    }

                    if let nextEvent = summary.calendar.items.first {
                        Link(destination: CloverFormatters.resolveDeepLink(baseURL: baseURL, path: nextEvent.deepLink)) {
                            VStack(alignment: .leading, spacing: 1.5) {
                                Text(nextEvent.title)
                                    .font(.system(size: 10.5, weight: .semibold))
                                    .foregroundStyle(CloverTheme.ink)
                                    .lineLimit(1)
                                    .truncationMode(.tail)
                                Text(CloverFormatters.formatCalendarStart(nextEvent.startAt))
                                    .font(.system(size: 9.5, weight: .medium))
                                    .foregroundStyle(CloverTheme.teal)
                                    .lineLimit(1)
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(.horizontal, 7)
                            .padding(.vertical, 5)
                            .background(CloverTheme.surface, in: RoundedRectangle(cornerRadius: 7))
                            .overlay(
                                RoundedRectangle(cornerRadius: 7)
                                    .stroke(CloverTheme.border, lineWidth: 0.75)
                            )
                        }
                    } else {
                        CompactEmptyHint(text: "Calendar clear")
                    }

                    // Latest Notification snippet
                    Link(destination: CloverFormatters.resolveDeepLink(baseURL: baseURL, path: summary.notifications.items.first?.deepLink ?? summary.notifications.deepLink)) {
                        HStack(spacing: 5) {
                            Image(systemName: "bell.fill")
                                .font(.system(size: 9))
                                .foregroundStyle(summary.notifications.unreadCount > 0 ? CloverTheme.amber : CloverTheme.subtle)
                            if let notif = summary.notifications.items.first {
                                Text(notif.title)
                                    .font(.system(size: 10, weight: .medium))
                                    .foregroundStyle(CloverTheme.ink)
                                    .lineLimit(1)
                                    .truncationMode(.tail)
                            } else {
                                Text("All caught up")
                                    .font(.system(size: 10))
                                    .foregroundStyle(CloverTheme.muted)
                                    .lineLimit(1)
                            }
                            Spacer(minLength: 2)
                            if summary.notifications.unreadCount > 0 {
                                Text("\(summary.notifications.unreadCount)")
                                    .font(.system(size: 9, weight: .bold))
                                    .foregroundStyle(.white)
                                    .padding(.horizontal, 5)
                                    .padding(.vertical, 1)
                                    .background(CloverTheme.red, in: Capsule())
                            }
                        }
                        .padding(.horizontal, 7)
                        .padding(.vertical, 5)
                        .background(CloverTheme.surface, in: RoundedRectangle(cornerRadius: 7))
                        .overlay(
                            RoundedRectangle(cornerRadius: 7)
                                .stroke(CloverTheme.border, lineWidth: 0.75)
                        )
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .padding(2)
    }
}

// MARK: - Large Widget (.systemLarge)

private struct LargeCloverWidgetView: View {
    let summary: CloverWidgetSummary
    let baseURL: String
    let statusBanner: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            // Header
            HStack(alignment: .center, spacing: 6) {
                Circle()
                    .fill(CloverTheme.teal)
                    .frame(width: 8, height: 8)
                Text(summary.studioName)
                    .font(.system(size: 13, weight: .bold))
                    .foregroundStyle(CloverTheme.ink)
                    .lineLimit(1)
                    .truncationMode(.tail)

                Spacer(minLength: 4)

                if let banner = statusBanner {
                    Text(banner)
                        .font(.system(size: 9.5, weight: .semibold))
                        .foregroundStyle(CloverTheme.amber)
                        .padding(.horizontal, 7)
                        .padding(.vertical, 2.5)
                        .background(CloverTheme.amberSoft, in: Capsule())
                        .lineLimit(1)
                } else {
                    Text("Updated \(CloverFormatters.relativeTime(summary.generatedAt))")
                        .font(.system(size: 10, weight: .medium))
                        .foregroundStyle(CloverTheme.subtle)
                }
            }

            // Section 1: Pending Inquiries
            WidgetSectionCard(
                title: "Pending Inquiries",
                icon: "tray.full.fill",
                badgeText: "\(summary.pendingInquiries.totalCount)",
                badgeTint: CloverTheme.teal,
                headerLink: CloverFormatters.resolveDeepLink(baseURL: baseURL, path: summary.pendingInquiries.deepLink)
            ) {
                if summary.pendingInquiries.items.isEmpty {
                    CompactEmptyHint(text: "No open leads waiting for follow-up")
                } else {
                    VStack(spacing: 5) {
                        ForEach(summary.pendingInquiries.items.prefix(3)) { item in
                            Link(destination: CloverFormatters.resolveDeepLink(baseURL: baseURL, path: item.deepLink)) {
                                HStack(spacing: 6) {
                                    VStack(alignment: .leading, spacing: 1) {
                                        Text(item.clientName)
                                            .font(.system(size: 11, weight: .semibold))
                                            .foregroundStyle(CloverTheme.ink)
                                            .lineLimit(1)
                                            .truncationMode(.tail)
                                        Text(
                                            [item.inquiryType, CloverFormatters.formatShortDate(item.eventDate)]
                                                .compactMap { $0 }
                                                .joined(separator: " • ")
                                        )
                                        .font(.system(size: 9.5))
                                        .foregroundStyle(CloverTheme.muted)
                                        .lineLimit(1)
                                        .truncationMode(.tail)
                                    }
                                    Spacer(minLength: 4)
                                    Text(item.status)
                                        .font(.system(size: 9, weight: .semibold))
                                        .foregroundStyle(CloverTheme.teal)
                                        .padding(.horizontal, 6)
                                        .padding(.vertical, 2)
                                        .background(CloverTheme.tealSoft, in: Capsule())
                                        .lineLimit(1)
                                }
                            }
                        }
                    }
                }
            }

            // Section 2: Calendar
            WidgetSectionCard(
                title: "Upcoming Calendar",
                icon: "calendar",
                badgeText: "\(summary.calendar.upcomingCount)",
                badgeTint: CloverTheme.indigo,
                headerLink: CloverFormatters.resolveDeepLink(baseURL: baseURL, path: summary.calendar.deepLink)
            ) {
                if summary.calendar.items.isEmpty {
                    CompactEmptyHint(text: "No upcoming shoots or consultations")
                } else {
                    VStack(spacing: 5) {
                        ForEach(summary.calendar.items.prefix(3)) { ev in
                            Link(destination: CloverFormatters.resolveDeepLink(baseURL: baseURL, path: ev.deepLink)) {
                                HStack(spacing: 6) {
                                    Text(CloverFormatters.formatCalendarStart(ev.startAt))
                                        .font(.system(size: 9.5, weight: .bold))
                                        .foregroundStyle(CloverTheme.teal)
                                        .frame(width: 78, alignment: .leading)
                                        .lineLimit(1)
                                    Text(ev.title)
                                        .font(.system(size: 11, weight: .medium))
                                        .foregroundStyle(CloverTheme.ink)
                                        .lineLimit(1)
                                        .truncationMode(.tail)
                                    Spacer(minLength: 2)
                                    if let loc = ev.location, !loc.isEmpty {
                                        Text(loc)
                                            .font(.system(size: 9))
                                            .foregroundStyle(CloverTheme.subtle)
                                            .lineLimit(1)
                                            .truncationMode(.tail)
                                            .frame(maxWidth: 72, alignment: .trailing)
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Section 3: Notifications
            WidgetSectionCard(
                title: "Notifications",
                icon: "bell.fill",
                badgeText: "\(summary.notifications.unreadCount)",
                badgeTint: summary.notifications.unreadCount > 0 ? CloverTheme.red : CloverTheme.muted,
                headerLink: CloverFormatters.resolveDeepLink(baseURL: baseURL, path: summary.notifications.deepLink)
            ) {
                if summary.notifications.items.isEmpty {
                    CompactEmptyHint(text: "You're all caught up")
                } else {
                    VStack(spacing: 4.5) {
                        ForEach(summary.notifications.items.prefix(2)) { notif in
                            Link(destination: CloverFormatters.resolveDeepLink(baseURL: baseURL, path: notif.deepLink)) {
                                HStack(spacing: 6) {
                                    Circle()
                                        .fill(notificationDotColor(notif.type))
                                        .frame(width: 6, height: 6)
                                    VStack(alignment: .leading, spacing: 0.5) {
                                        Text(notif.title)
                                            .font(.system(size: 10.5, weight: .semibold))
                                            .foregroundStyle(CloverTheme.ink)
                                            .lineLimit(1)
                                            .truncationMode(.tail)
                                        Text(notif.message)
                                            .font(.system(size: 9.5))
                                            .foregroundStyle(CloverTheme.muted)
                                            .lineLimit(1)
                                            .truncationMode(.tail)
                                    }
                                    Spacer(minLength: 4)
                                    Text(CloverFormatters.relativeTime(notif.createdAt))
                                        .font(.system(size: 9))
                                        .foregroundStyle(CloverTheme.subtle)
                                }
                            }
                        }
                    }
                }
            }
        }
        .padding(2)
    }

    private func notificationDotColor(_ type: String) -> Color {
        switch type {
        case "overdue": return CloverTheme.red
        case "payment", "contract", "proposal": return CloverTheme.teal
        case "form": return CloverTheme.indigo
        default: return CloverTheme.amber
        }
    }
}

// MARK: - Reusable Editorial Subviews

private struct WidgetSectionCard<Content: View>: View {
    let title: String
    let icon: String
    let badgeText: String
    let badgeTint: Color
    let headerLink: URL
    @ViewBuilder let content: () -> Content

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Link(destination: headerLink) {
                HStack(spacing: 5) {
                    Image(systemName: icon)
                        .font(.system(size: 9.5, weight: .semibold))
                        .foregroundStyle(badgeTint)
                    Text(title.uppercased())
                        .font(.system(size: 9.5, weight: .bold))
                        .tracking(0.6)
                        .foregroundStyle(CloverTheme.muted)
                        .lineLimit(1)
                    Spacer(minLength: 4)
                    Text(badgeText)
                        .font(.system(size: 9.5, weight: .bold))
                        .foregroundStyle(badgeTint)
                        .padding(.horizontal, 6)
                        .padding(.vertical, 1)
                        .background(badgeTint.opacity(0.12), in: Capsule())
                }
            }

            content()
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 8)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(CloverTheme.surface, in: RoundedRectangle(cornerRadius: 10))
        .overlay(
            RoundedRectangle(cornerRadius: 10)
                .stroke(CloverTheme.border, lineWidth: 0.75)
        )
    }
}

private struct CompactEmptyHint: View {
    let text: String
    var body: some View {
        Text(text)
            .font(.system(size: 10))
            .foregroundStyle(CloverTheme.subtle)
            .lineLimit(1)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.vertical, 4)
    }
}

private struct UnconfiguredWidgetView: View {
    var body: some View {
        VStack(spacing: 8) {
            Image(systemName: "leaf.circle.fill")
                .font(.system(size: 26))
                .foregroundStyle(CloverTheme.teal)
            Text("Connect Clover Studio")
                .font(.system(size: 13, weight: .bold))
                .foregroundStyle(CloverTheme.ink)
            Text("Open the Clover Widget app to enter your Clover URL and read-only widget token.")
                .font(.system(size: 10.5))
                .foregroundStyle(CloverTheme.muted)
                .multilineTextAlignment(.center)
                .lineLimit(3)
        }
        .padding(12)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

private struct ErrorWidgetView: View {
    let icon: String
    let title: String
    let subtitle: String

    var body: some View {
        VStack(spacing: 7) {
            Image(systemName: icon)
                .font(.system(size: 22))
                .foregroundStyle(CloverTheme.amber)
            Text(title)
                .font(.system(size: 12.5, weight: .bold))
                .foregroundStyle(CloverTheme.ink)
                .lineLimit(1)
            Text(subtitle)
                .font(.system(size: 10))
                .foregroundStyle(CloverTheme.muted)
                .multilineTextAlignment(.center)
                .lineLimit(3)
        }
        .padding(12)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

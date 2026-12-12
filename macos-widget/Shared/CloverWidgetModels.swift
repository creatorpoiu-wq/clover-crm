import Foundation

// MARK: - API Response Models

struct CloverWidgetSummary: Codable, Equatable {
    let success: Bool
    let studioName: String
    let generatedAt: String
    let calendar: WidgetCalendarSection
    let notifications: WidgetNotificationsSection
    let pendingInquiries: WidgetPendingInquiriesSection

    static let empty = CloverWidgetSummary(
        success: true,
        studioName: "Clover Studio",
        generatedAt: ISO8601DateFormatter().string(from: Date()),
        calendar: WidgetCalendarSection(upcomingCount: 0, deepLink: "/dashboard/calendar", items: []),
        notifications: WidgetNotificationsSection(unreadCount: 0, deepLink: "/dashboard", items: []),
        pendingInquiries: WidgetPendingInquiriesSection(totalCount: 0, deepLink: "/dashboard/pipeline", items: [])
    )

    static let previewPlaceholder = CloverWidgetSummary(
        success: true,
        studioName: "Clover Studio",
        generatedAt: ISO8601DateFormatter().string(from: Date()),
        calendar: WidgetCalendarSection(
            upcomingCount: 3,
            deepLink: "/dashboard/calendar",
            items: [
                WidgetCalendarItem(
                    id: "sample-1",
                    title: "Chris & Emily — Weddings",
                    startAt: "2026-12-18",
                    endAt: nil,
                    clientName: "Chris & Emily",
                    location: "Hibiscus Lodge",
                    kind: "shoot",
                    deepLink: "/dashboard/calendar"
                ),
                WidgetCalendarItem(
                    id: "sample-2",
                    title: "Consultation Call — Jodi Castle",
                    startAt: "2026-12-19T15:00:00Z",
                    endAt: "2026-12-19T15:30:00Z",
                    clientName: "Jodi Castle",
                    location: "Google Meet",
                    kind: "meeting",
                    deepLink: "/dashboard/calendar"
                ),
                WidgetCalendarItem(
                    id: "sample-3",
                    title: "Ella & Royle — Portraits",
                    startAt: "2026-12-22",
                    endAt: nil,
                    clientName: "Ella & Royle",
                    location: "Botanical Gardens",
                    kind: "session",
                    deepLink: "/dashboard/calendar"
                )
            ]
        ),
        notifications: WidgetNotificationsSection(
            unreadCount: 2,
            deepLink: "/dashboard",
            items: [
                WidgetNotificationItem(
                    id: "notif-1",
                    title: "New Email • Jodi Castle",
                    message: "We would love to book the Signature Wedding collection!",
                    type: "email",
                    createdAt: ISO8601DateFormatter().string(from: Date().addingTimeInterval(-900)),
                    deepLink: "/dashboard/hub"
                ),
                WidgetNotificationItem(
                    id: "notif-2",
                    title: "Contract Signed",
                    message: "Signature Photo + Video Agreement finalized",
                    type: "contract",
                    createdAt: ISO8601DateFormatter().string(from: Date().addingTimeInterval(-7200)),
                    deepLink: "/dashboard"
                )
            ]
        ),
        pendingInquiries: WidgetPendingInquiriesSection(
            totalCount: 4,
            deepLink: "/dashboard/pipeline",
            items: [
                WidgetPendingInquiryItem(
                    id: "inq-1",
                    inquiryId: 101,
                    clientName: "Jodi Castle",
                    inquiryType: "Weddings",
                    eventDate: "2026-12-20",
                    status: "New Inquiry",
                    createdAt: ISO8601DateFormatter().string(from: Date().addingTimeInterval(-1800)),
                    deepLink: "/dashboard/hub"
                ),
                WidgetPendingInquiryItem(
                    id: "inq-2",
                    inquiryId: 102,
                    clientName: "Maya & Devon",
                    inquiryType: "Engagement",
                    eventDate: "2027-01-14",
                    status: "Needs Reply",
                    createdAt: ISO8601DateFormatter().string(from: Date().addingTimeInterval(-5400)),
                    deepLink: "/dashboard/hub"
                ),
                WidgetPendingInquiryItem(
                    id: "inq-3",
                    inquiryId: 103,
                    clientName: "Lauren Brooks",
                    inquiryType: "Portraits",
                    eventDate: "2027-02-02",
                    status: "Proposal Sent",
                    createdAt: ISO8601DateFormatter().string(from: Date().addingTimeInterval(-14400)),
                    deepLink: "/dashboard/pipeline"
                )
            ]
        )
    )
}

struct WidgetCalendarSection: Codable, Equatable {
    let upcomingCount: Int
    let deepLink: String
    let items: [WidgetCalendarItem]
}

struct WidgetCalendarItem: Codable, Equatable, Identifiable {
    let id: String
    let title: String
    let startAt: String
    let endAt: String?
    let clientName: String?
    let location: String?
    let kind: String
    let deepLink: String
}

struct WidgetNotificationsSection: Codable, Equatable {
    let unreadCount: Int
    let deepLink: String
    let items: [WidgetNotificationItem]
}

struct WidgetNotificationItem: Codable, Equatable, Identifiable {
    let id: String
    let title: String
    let message: String
    let type: String
    let createdAt: String
    let deepLink: String
}

struct WidgetPendingInquiriesSection: Codable, Equatable {
    let totalCount: Int
    let deepLink: String
    let items: [WidgetPendingInquiryItem]
}

struct WidgetPendingInquiryItem: Codable, Equatable, Identifiable {
    let id: String
    let inquiryId: Int
    let clientName: String
    let inquiryType: String
    let eventDate: String?
    let status: String
    let createdAt: String
    let deepLink: String
}

// MARK: - Formatting & Deep-Link Helpers

enum CloverFormatters {
    private static let isoWithFrac: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()

    private static let isoBasic: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime]
        return f
    }()

    private static let ymdFormatter: DateFormatter = {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()

    private static let shortDateFormatter: DateFormatter = {
        let f = DateFormatter()
        f.dateFormat = "MMM d"
        return f
    }()

    private static let shortDateTimeFormatter: DateFormatter = {
        let f = DateFormatter()
        f.dateFormat = "MMM d, h:mm a"
        return f
    }()

    private static let timeOnlyFormatter: DateFormatter = {
        let f = DateFormatter()
        f.dateFormat = "h:mm a"
        return f
    }()

    static func parseDate(_ raw: String?) -> (date: Date, isDateOnly: Bool)? {
        guard let raw = raw?.trimmingCharacters(in: .whitespacesAndNewlines), !raw.isEmpty else {
            return nil
        }
        if raw.count == 10, let d = ymdFormatter.date(from: raw) {
            return (d, true)
        }
        if let d = isoWithFrac.date(from: raw) {
            return (d, false)
        }
        if let d = isoBasic.date(from: raw) {
            return (d, false)
        }
        if raw.count >= 10, let d = ymdFormatter.date(from: String(raw.prefix(10))) {
            return (d, true)
        }
        return nil
    }

    static func formatCalendarStart(_ raw: String) -> String {
        guard let parsed = parseDate(raw) else { return raw }
        let cal = Calendar.current
        if cal.isDateInToday(parsed.date) {
            return parsed.isDateOnly ? "Today" : "Today, \(timeOnlyFormatter.string(from: parsed.date))"
        }
        if cal.isDateInTomorrow(parsed.date) {
            return parsed.isDateOnly ? "Tomorrow" : "Tmrw, \(timeOnlyFormatter.string(from: parsed.date))"
        }
        return parsed.isDateOnly
            ? shortDateFormatter.string(from: parsed.date)
            : shortDateTimeFormatter.string(from: parsed.date)
    }

    static func formatShortDate(_ raw: String?) -> String? {
        guard let parsed = parseDate(raw) else { return nil }
        return shortDateFormatter.string(from: parsed.date)
    }

    static func relativeTime(_ raw: String) -> String {
        guard let parsed = parseDate(raw) else { return "" }
        let diff = max(0, Date().timeIntervalSince(parsed.date))
        let mins = Int(diff / 60)
        if mins < 1 { return "now" }
        if mins < 60 { return "\(mins)m" }
        let hours = mins / 60
        if hours < 24 { return "\(hours)h" }
        return "\(hours / 24)d"
    }

    static func resolveDeepLink(
        baseURL: String,
        path: String,
        preferDesktopApp: Bool? = nil
    ) -> URL {
        let safePath = path.hasPrefix("/") ? path : "/\(path)"
        let useDesktop = preferDesktopApp ?? CloverWidgetStore.shared.openInDesktopApp

        if useDesktop {
            var comps = URLComponents()
            comps.scheme = "clover"
            comps.host = "open"
            comps.queryItems = [URLQueryItem(name: "path", value: safePath)]
            if let desktopURL = comps.url {
                return desktopURL
            }
        }

        let cleanedBase = baseURL
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        if let url = URL(string: "\(cleanedBase)\(safePath)"), !cleanedBase.isEmpty {
            return url
        }
        return URL(string: "https://clover-crm.vercel.app\(safePath)")!
    }
}

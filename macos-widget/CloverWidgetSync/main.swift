import Foundation
import WidgetKit

/// Lightweight macOS helper embedded inside Clover.app/Contents/Resources/CloverWidgetSync.
/// Reads configuration JSON over stdin (never argv) so tokens are never exposed in process lists,
/// syncs directly into the signed App Group UserDefaults shared with CloverWidgetExtension.appex,
/// and triggers immediate WidgetKit timeline reloads.

struct SyncRequest: Codable {
    var appGroupId: String
    var baseUrl: String?
    var widgetToken: String?
    var clearToken: Bool?
    var openInDesktopApp: Bool?
    var cachedSummaryJson: String?
}

struct ExportResponse: Codable {
    var ok: Bool
    var baseUrl: String?
    var widgetToken: String?
    var openInDesktopApp: Bool?
    var error: String?
}

private enum Keys {
    static let baseURL = "clover_widget_base_url"
    static let sharedReadOnlyToken = "clover_widget_readonly_token"
    static let openInDesktopApp = "clover_widget_open_in_desktop_app"
    static let cachedSummaryData = "clover_widget_cached_summary"
    static let lastSyncDate = "clover_widget_last_sync_date"
}

func emitJSON<T: Encodable>(_ value: T) {
    let encoder = JSONEncoder()
    if let data = try? encoder.encode(value), let str = String(data: data, encoding: .utf8) {
        print(str)
    }
}

func reloadCloverWidgets() {
    WidgetCenter.shared.reloadTimelines(ofKind: "CloverStudioWidget")
    WidgetCenter.shared.reloadAllTimelines()
}

let args = Array(CommandLine.arguments.dropFirst())
let command = args.first ?? "--reload"

switch command {
case "--sync":
    let stdinData = FileHandle.standardInput.readDataToEndOfFile()
    guard let req = try? JSONDecoder().decode(SyncRequest.self, from: stdinData) else {
        emitJSON(ExportResponse(ok: false, error: "Invalid JSON payload on stdin"))
        exit(1)
    }

    guard let defaults = UserDefaults(suiteName: req.appGroupId) else {
        emitJSON(ExportResponse(ok: false, error: "Unable to open App Group suite \(req.appGroupId)"))
        exit(1)
    }

    if let baseUrl = req.baseUrl?.trimmingCharacters(in: .whitespacesAndNewlines), !baseUrl.isEmpty {
        let cleaned = baseUrl.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        defaults.set(cleaned, forKey: Keys.baseURL)
    }

    if req.clearToken == true {
        defaults.removeObject(forKey: Keys.sharedReadOnlyToken)
    } else if let token = req.widgetToken?.trimmingCharacters(in: .whitespacesAndNewlines), !token.isEmpty {
        defaults.set(token, forKey: Keys.sharedReadOnlyToken)
    }

    if let openInApp = req.openInDesktopApp {
        defaults.set(openInApp, forKey: Keys.openInDesktopApp)
    } else if defaults.object(forKey: Keys.openInDesktopApp) == nil {
        defaults.set(true, forKey: Keys.openInDesktopApp)
    }

    if let summaryJson = req.cachedSummaryJson, let data = summaryJson.data(using: .utf8), !data.isEmpty {
        defaults.set(data, forKey: Keys.cachedSummaryData)
        defaults.set(Date(), forKey: Keys.lastSyncDate)
    }

    defaults.synchronize()
    reloadCloverWidgets()
    // Brief runloop spin so WidgetKit XPC reload request flushes cleanly before exit
    RunLoop.current.run(until: Date().addingTimeInterval(0.15))
    emitJSON(ExportResponse(ok: true))

case "--import":
    let groupId = args.count >= 2 ? args[1] : ""
    guard !groupId.isEmpty, let defaults = UserDefaults(suiteName: groupId) else {
        emitJSON(ExportResponse(ok: false, error: "Missing or invalid appGroupId"))
        exit(1)
    }
    let baseUrl = defaults.string(forKey: Keys.baseURL)?.trimmingCharacters(in: .whitespacesAndNewlines)
    let token = defaults.string(forKey: Keys.sharedReadOnlyToken)?.trimmingCharacters(in: .whitespacesAndNewlines)
    let openInDesktopApp = defaults.object(forKey: Keys.openInDesktopApp) == nil ? true : defaults.bool(forKey: Keys.openInDesktopApp)
    emitJSON(ExportResponse(ok: true, baseUrl: baseUrl, widgetToken: token, openInDesktopApp: openInDesktopApp))

case "--reload":
    reloadCloverWidgets()
    RunLoop.current.run(until: Date().addingTimeInterval(0.15))
    emitJSON(ExportResponse(ok: true))

default:
    emitJSON(ExportResponse(ok: false, error: "Unknown command \(command)"))
    exit(1)
}

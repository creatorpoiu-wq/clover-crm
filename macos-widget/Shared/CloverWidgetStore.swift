import Foundation
import Security

/// Persists Clover base URL, read-only widget token, and offline snapshot cache
/// across both CloverWidgetApp and CloverWidgetExtension via the signed macOS App Group container
/// (`$(TeamIdentifierPrefix)com.clovercrm.widget`) and macOS Keychain.
final class CloverWidgetStore {
    static let shared = CloverWidgetStore()

    /// Resolved automatically from Info.plist (`$(TeamIdentifierPrefix)com.clovercrm.widget`)
    /// so macOS App Sandbox shares storage cleanly between Host App and WidgetKit Extension.
    static let appGroupID: String = {
        if let raw = Bundle.main.object(forInfoDictionaryKey: "CloverAppGroupID") as? String {
            let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
            if !trimmed.isEmpty && !trimmed.contains("$(") {
                return trimmed
            }
        }
        return "group.com.clovercrm.widget"
    }()

    private static let keychainService = "com.clovercrm.macos.widget"
    private static let keychainAccount = "clover_widget_token"

    private enum Keys {
        static let baseURL = "clover_widget_base_url"
        static let sharedReadOnlyToken = "clover_widget_readonly_token"
        static let openInDesktopApp = "clover_widget_open_in_desktop_app"
        static let cachedSummaryData = "clover_widget_cached_summary"
        static let lastSyncDate = "clover_widget_last_sync_date"
    }

    private let defaults: UserDefaults

    private init() {
        self.defaults = UserDefaults(suiteName: Self.appGroupID) ?? .standard
    }

    // MARK: - Base URL

    var baseURL: String {
        get {
            defaults.string(forKey: Keys.baseURL)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        }
        set {
            let trimmed = newValue
                .trimmingCharacters(in: .whitespacesAndNewlines)
                .trimmingCharacters(in: CharacterSet(charactersIn: "/"))
            defaults.set(trimmed, forKey: Keys.baseURL)
            defaults.synchronize()
        }
    }

    // MARK: - Token Storage (Keychain + Sandboxed App Group Container)

    var widgetToken: String {
        get {
            if let kc = readKeychainToken(), !kc.isEmpty {
                return kc
            }
            return defaults.string(forKey: Keys.sharedReadOnlyToken)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        }
        set {
            let cleaned = newValue.trimmingCharacters(in: .whitespacesAndNewlines)
            if cleaned.isEmpty {
                deleteKeychainToken()
                defaults.removeObject(forKey: Keys.sharedReadOnlyToken)
            } else {
                saveKeychainToken(cleaned)
                // Also mirror into the sandboxed App Group container so WidgetKit Extension
                // can read it reliably even with Personal Team signing (where Keychain groups aren't shared).
                defaults.set(cleaned, forKey: Keys.sharedReadOnlyToken)
            }
            defaults.synchronize()
        }
    }

    var isConfigured: Bool {
        !baseURL.isEmpty && !widgetToken.isEmpty && URL(string: baseURL) != nil
    }

    /// When true (default), widget clicks open inside the native Clover Desktop App (`clover://open?path=...`).
    /// When false, widget clicks open in the default web browser (`https://...`).
    var openInDesktopApp: Bool {
        get {
            if defaults.object(forKey: Keys.openInDesktopApp) == nil {
                return true
            }
            return defaults.bool(forKey: Keys.openInDesktopApp)
        }
        set {
            defaults.set(newValue, forKey: Keys.openInDesktopApp)
            defaults.synchronize()
        }
    }

    // MARK: - Offline Snapshot Cache

    func saveCachedSummary(_ summary: CloverWidgetSummary) {
        if let data = try? JSONEncoder().encode(summary) {
            defaults.set(data, forKey: Keys.cachedSummaryData)
            defaults.set(Date(), forKey: Keys.lastSyncDate)
            defaults.synchronize()
        }
    }

    func loadCachedSummary() -> CloverWidgetSummary? {
        guard let data = defaults.data(forKey: Keys.cachedSummaryData) else { return nil }
        return try? JSONDecoder().decode(CloverWidgetSummary.self, from: data)
    }

    var lastSyncDate: Date? {
        defaults.object(forKey: Keys.lastSyncDate) as? Date
    }

    func clearCache() {
        defaults.removeObject(forKey: Keys.cachedSummaryData)
        defaults.removeObject(forKey: Keys.lastSyncDate)
        defaults.synchronize()
    }

    // MARK: - Keychain Primitives

    private func saveKeychainToken(_ token: String) {
        guard let encoded = token.data(using: .utf8) else { return }
        deleteKeychainToken()

        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: Self.keychainService,
            kSecAttrAccount as String: Self.keychainAccount,
            kSecValueData as String: encoded,
            kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlock
        ]
        SecItemAdd(query as CFDictionary, nil)
    }

    private func readKeychainToken() -> String? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: Self.keychainService,
            kSecAttrAccount as String: Self.keychainAccount,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne
        ]
        var result: AnyObject?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        guard status == errSecSuccess, let data = result as? Data else {
            return nil
        }
        return String(data: data, encoding: .utf8)
    }

    private func deleteKeychainToken() {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: Self.keychainService,
            kSecAttrAccount as String: Self.keychainAccount
        ]
        SecItemDelete(query as CFDictionary)
    }
}

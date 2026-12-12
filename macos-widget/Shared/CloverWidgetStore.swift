import Foundation
import Security

/// Persists Clover base URL and offline snapshot cache in an App Group UserDefaults suite,
/// and stores the user's private read-only widget token securely in the macOS Keychain.
final class CloverWidgetStore {
    static let shared = CloverWidgetStore()

    /// Update this App Group identifier to match your Apple Developer Team signing settings in Xcode.
    static let appGroupID = "group.com.clovercrm.widget"
    private static let keychainService = "com.clovercrm.macos.widget"
    private static let keychainAccount = "clover_widget_token"

    private enum Keys {
        static let baseURL = "clover_widget_base_url"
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
        }
    }

    // MARK: - Keychain Token Storage

    var widgetToken: String {
        get { readKeychainToken() ?? "" }
        set {
            let cleaned = newValue.trimmingCharacters(in: .whitespacesAndNewlines)
            if cleaned.isEmpty {
                deleteKeychainToken()
            } else {
                saveKeychainToken(cleaned)
            }
        }
    }

    var isConfigured: Bool {
        !baseURL.isEmpty && !widgetToken.isEmpty && URL(string: baseURL) != nil
    }

    // MARK: - Offline Snapshot Cache

    func saveCachedSummary(_ summary: CloverWidgetSummary) {
        if let data = try? JSONEncoder().encode(summary) {
            defaults.set(data, forKey: Keys.cachedSummaryData)
            defaults.set(Date(), forKey: Keys.lastSyncDate)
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

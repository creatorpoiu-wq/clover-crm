import Foundation

enum CloverWidgetAPIError: LocalizedError, Equatable {
    case missingConfiguration
    case invalidBaseURL
    case unauthorized
    case serverError(Int)
    case decodingFailed
    case network(String)

    var errorDescription: String? {
        switch self {
        case .missingConfiguration:
            return "Configure your Clover URL and Widget Token in the Clover Widget app."
        case .invalidBaseURL:
            return "Enter a valid https:// Clover base URL."
        case .unauthorized:
            return "Widget token rejected (401). Generate a fresh token in Clover Settings > Integrations."
        case .serverError(let code):
            return "Clover returned HTTP \(code). Showing cached snapshot if available."
        case .decodingFailed:
            return "Could not parse summary payload from Clover."
        case .network(let msg):
            return msg
        }
    }
}

final class CloverAPIClient {
    static let shared = CloverAPIClient()

    private let session: URLSession

    private init() {
        let cfg = URLSessionConfiguration.ephemeral
        cfg.timeoutIntervalForRequest = 12
        cfg.timeoutIntervalForResource = 18
        cfg.waitsForConnectivity = false
        self.session = URLSession(configuration: cfg)
    }

    func fetchSummary(
        baseURL: String? = nil,
        token: String? = nil
    ) async throws -> CloverWidgetSummary {
        let store = CloverWidgetStore.shared
        let rawBase = (baseURL ?? store.baseURL)
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        let rawToken = (token ?? store.widgetToken)
            .trimmingCharacters(in: .whitespacesAndNewlines)

        guard !rawBase.isEmpty, !rawToken.isEmpty else {
            throw CloverWidgetAPIError.missingConfiguration
        }

        guard let endpoint = URL(string: "\(rawBase)/api/widget/summary"),
              let scheme = endpoint.scheme?.lowercased(),
              scheme == "https" || scheme == "http" else {
            throw CloverWidgetAPIError.invalidBaseURL
        }

        var request = URLRequest(url: endpoint)
        request.httpMethod = "GET"
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue("Bearer \(rawToken)", forHTTPHeaderField: "Authorization")
        request.setValue(rawToken, forHTTPHeaderField: "x-clover-widget-key")

        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await session.data(for: request)
        } catch {
            throw CloverWidgetAPIError.network(error.localizedDescription)
        }

        guard let http = response as? HTTPURLResponse else {
            throw CloverWidgetAPIError.network("Invalid network response.")
        }

        if http.statusCode == 401 || http.statusCode == 403 {
            throw CloverWidgetAPIError.unauthorized
        }
        guard (200...299).contains(http.statusCode) else {
            throw CloverWidgetAPIError.serverError(http.statusCode)
        }

        do {
            let decoded = try JSONDecoder().decode(CloverWidgetSummary.self, from: data)
            if baseURL == nil && token == nil {
                store.saveCachedSummary(decoded)
            }
            return decoded
        } catch {
            throw CloverWidgetAPIError.decodingFailed
        }
    }
}

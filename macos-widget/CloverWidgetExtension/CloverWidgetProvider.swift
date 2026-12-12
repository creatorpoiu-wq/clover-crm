import Foundation
import WidgetKit

enum CloverWidgetState: Equatable {
    case ready(CloverWidgetSummary, isStale: Bool)
    case unconfigured
    case unauthorized(cached: CloverWidgetSummary?)
    case error(String, cached: CloverWidgetSummary?)
}

struct CloverWidgetEntry: TimelineEntry {
    let date: Date
    let baseURL: String
    let state: CloverWidgetState

    var summary: CloverWidgetSummary? {
        switch state {
        case .ready(let s, _):
            return s
        case .unauthorized(let cached):
            return cached
        case .error(_, let cached):
            return cached
        case .unconfigured:
            return nil
        }
    }
}

struct CloverWidgetProvider: TimelineProvider {
    /// Periodic refresh cadence: 15 minutes
    private let refreshIntervalSeconds: TimeInterval = 15 * 60

    func placeholder(in context: Context) -> CloverWidgetEntry {
        CloverWidgetEntry(
            date: Date(),
            baseURL: CloverWidgetStore.shared.baseURL,
            state: .ready(.previewPlaceholder, isStale: false)
        )
    }

    func getSnapshot(in context: Context, completion: @escaping (CloverWidgetEntry) -> Void) {
        let store = CloverWidgetStore.shared
        if context.isPreview {
            completion(
                CloverWidgetEntry(
                    date: Date(),
                    baseURL: store.baseURL,
                    state: .ready(store.loadCachedSummary() ?? .previewPlaceholder, isStale: false)
                )
            )
            return
        }

        if let cached = store.loadCachedSummary() {
            completion(
                CloverWidgetEntry(
                    date: Date(),
                    baseURL: store.baseURL,
                    state: .ready(cached, isStale: false)
                )
            )
            return
        }

        completion(
            CloverWidgetEntry(
                date: Date(),
                baseURL: store.baseURL,
                state: store.isConfigured ? .ready(.empty, isStale: false) : .unconfigured
            )
        )
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<CloverWidgetEntry>) -> Void) {
        let store = CloverWidgetStore.shared
        let baseURL = store.baseURL
        let nextRefresh = Date().addingTimeInterval(refreshIntervalSeconds)

        guard store.isConfigured else {
            let entry = CloverWidgetEntry(date: Date(), baseURL: baseURL, state: .unconfigured)
            completion(Timeline(entries: [entry], policy: .after(nextRefresh)))
            return
        }

        Task {
            do {
                let fresh = try await CloverAPIClient.shared.fetchSummary()
                let entry = CloverWidgetEntry(
                    date: Date(),
                    baseURL: baseURL,
                    state: .ready(fresh, isStale: false)
                )
                completion(Timeline(entries: [entry], policy: .after(nextRefresh)))
            } catch let apiError as CloverWidgetAPIError {
                let cached = store.loadCachedSummary()
                let state: CloverWidgetState
                switch apiError {
                case .missingConfiguration, .invalidBaseURL:
                    state = .unconfigured
                case .unauthorized:
                    state = .unauthorized(cached: cached)
                default:
                    if let cached = cached {
                        state = .ready(cached, isStale: true)
                    } else {
                        state = .error(apiError.localizedDescription, cached: nil)
                    }
                }
                let retryDate = Date().addingTimeInterval(10 * 60)
                let entry = CloverWidgetEntry(date: Date(), baseURL: baseURL, state: state)
                completion(Timeline(entries: [entry], policy: .after(retryDate)))
            } catch {
                let cached = store.loadCachedSummary()
                let entry = CloverWidgetEntry(
                    date: Date(),
                    baseURL: baseURL,
                    state: cached != nil
                        ? .ready(cached!, isStale: true)
                        : .error("Unable to reach Clover.", cached: nil)
                )
                completion(Timeline(entries: [entry], policy: .after(Date().addingTimeInterval(10 * 60))))
            }
        }
    }
}

import SwiftUI
import WidgetKit

struct CloverStudioWidget: Widget {
    let kind: String = "CloverStudioWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: CloverWidgetProvider()) { entry in
            CloverWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("Clover Studio")
        .description("View pending inquiries, upcoming calendar events, and studio notifications at a glance.")
        .supportedFamilies([.systemMedium, .systemLarge])
    }
}

@main
struct CloverWidgetBundle: WidgetBundle {
    var body: some Widget {
        CloverStudioWidget()
    }
}

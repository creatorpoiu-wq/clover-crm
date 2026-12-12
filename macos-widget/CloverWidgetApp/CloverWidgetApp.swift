import SwiftUI

@main
struct CloverWidgetApp: App {
    var body: some Scene {
        WindowGroup("Clover Desktop Widget") {
            SettingsView()
                .frame(minWidth: 480, idealWidth: 520, minHeight: 520, idealHeight: 580)
        }
        .windowResizability(.contentSize)
    }
}

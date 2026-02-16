import Foundation
import OpenWearablesHealthCore

@objc(OpenWearablesReactNativeAppDelegateHelper)
public final class OpenWearablesReactNativeAppDelegateHelper: NSObject {
    @objc public static func restoreOnLaunch() {
        OWHSyncEngine.shared.restoreOnLaunch()
    }

    @objc public static func setBackgroundCompletionHandler(_ completionHandler: @escaping () -> Void) {
        OWHSyncEngine.setBackgroundCompletionHandler(completionHandler)
    }
}

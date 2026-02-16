import Foundation
import HealthKit
import UIKit
import OpenWearablesHealthCore

@objc(OpenWearablesReactNative)
class OpenWearablesReactNativeModule: RCTEventEmitter, OWHLogHandler {

    private let engine = OWHSyncEngine.shared
    private let permissionDefaults = UserDefaults(suiteName: "com.openwearables.healthsdk.config") ?? .standard
    private static let askedPermissionsKey = "askedPermissionTypes"
    private static let sdkVersionString = "0.1.0"

    override init() {
        super.init()
        engine.logHandler = self
    }

    @objc static override func requiresMainQueueSetup() -> Bool { false }

    override func supportedEvents() -> [String]! {
        return ["onLog", "onSyncStatus"]
    }

    // MARK: - OWHLogHandler

    func didLog(_ message: String) {
        guard self.bridge != nil else { return }
        DispatchQueue.main.async {
            self.sendEvent(withName: "onLog", body: ["message": message])
        }
    }

    private func sendSyncStatus(isSyncing: Bool, error: String? = nil) {
        guard self.bridge != nil else { return }
        var payload: [String: Any] = ["isSyncing": isSyncing]
        if let error = error {
            payload["error"] = error
        }
        DispatchQueue.main.async {
            self.sendEvent(withName: "onSyncStatus", body: payload)
        }
    }

    private func recordAskedPermissions(_ types: [String]) {
        var existing = Set(permissionDefaults.stringArray(forKey: Self.askedPermissionsKey) ?? [])
        types.forEach { existing.insert($0) }
        permissionDefaults.set(Array(existing), forKey: Self.askedPermissionsKey)
    }

    // MARK: - Module Methods

    @objc(configure:customSyncUrl:resolver:rejecter:)
    func configure(_ baseUrl: String, customSyncUrl: String?,
                   resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        engine.configure(baseUrl: baseUrl, customSyncUrl: customSyncUrl)
        resolve(nil)
    }

    @objc(signIn:accessToken:appId:appSecret:baseUrl:resolver:rejecter:)
    func signIn(_ userId: String, accessToken: String,
                appId: String?, appSecret: String?, baseUrl: String?,
                resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        engine.signIn(userId: userId, accessToken: accessToken,
                      appId: appId, appSecret: appSecret, baseUrl: baseUrl)
        resolve(nil)
    }

    @objc(signOut:rejecter:)
    func signOut(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        engine.signOut()
        resolve(nil)
    }

    @objc(restoreSession:rejecter:)
    func restoreSession(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        resolve(engine.restoreSession())
    }

    @objc(isSessionValid:rejecter:)
    func isSessionValid(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        resolve(engine.isSessionValid())
    }

    @objc(isSyncActive:rejecter:)
    func isSyncActive(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        resolve(engine.isSyncActive())
    }

    @objc(getStoredCredentials:rejecter:)
    func getStoredCredentials(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        resolve(engine.getStoredCredentials())
    }

    @objc(requestAuthorization:resolver:rejecter:)
    func requestAuthorization(_ types: [String],
                              resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        guard HKHealthStore.isHealthDataAvailable() else {
            resolve("healthDataUnavailable")
            return
        }
        engine.requestAuthorization(types: types) { ok in
            if ok { self.recordAskedPermissions(types) }
            resolve(ok ? "success" : "unknownError")
        }
    }

    @objc(syncNow:rejecter:)
    func syncNow(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        sendSyncStatus(isSyncing: true)
        engine.syncNow {
            self.sendSyncStatus(isSyncing: false)
            resolve(nil)
        }
    }

    @objc(startBackgroundSync:rejecter:)
    func startBackgroundSync(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        guard engine.isSessionValid() else {
            sendSyncStatus(isSyncing: false, error: "Not signed in")
            reject("not_signed_in", "Not signed in", nil)
            return
        }
        let started = engine.startBackgroundSync()
        if !started {
            sendSyncStatus(isSyncing: false, error: "Failed to start background sync")
        }
        resolve(started)
    }

    @objc(stopBackgroundSync:rejecter:)
    func stopBackgroundSync(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        engine.stopBackgroundSync()
        sendSyncStatus(isSyncing: false)
        resolve(nil)
    }

    @objc(resetAnchors:rejecter:)
    func resetAnchors(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        engine.resetAnchors()
        resolve(nil)
    }

    @objc(getSyncStatus:rejecter:)
    func getSyncStatus(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        resolve(engine.getSyncStatus())
    }

    @objc(resumeSync:rejecter:)
    func resumeSync(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        sendSyncStatus(isSyncing: true)
        engine.resumeSync { result in
            switch result {
            case .success:
                self.sendSyncStatus(isSyncing: false)
                resolve(nil)
            case .failure(let error):
                self.sendSyncStatus(isSyncing: false, error: error.localizedDescription)
                reject("no_session", error.localizedDescription, error)
            }
        }
    }

    @objc(clearSyncSession:rejecter:)
    func clearSyncSession(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        engine.clearSyncSession()
        resolve(nil)
    }

    // MARK: - New Feature Methods

    @objc(hasAskedForPermission:resolver:rejecter:)
    func hasAskedForPermission(_ type: String,
                               resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        let asked = permissionDefaults.stringArray(forKey: Self.askedPermissionsKey) ?? []
        resolve(asked.contains(type))
    }

    @objc(isTokenExpired:rejecter:)
    func isTokenExpired(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        resolve(OWHKeychain.isTokenExpired())
    }

    @objc(openPlatformHealthApp:rejecter:)
    func openPlatformHealthApp(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        DispatchQueue.main.async {
            if let url = URL(string: "x-apple-health://") {
                UIApplication.shared.open(url)
            }
            resolve(nil)
        }
    }

    @objc(sdkVersion:rejecter:)
    func sdkVersion(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        resolve(Self.sdkVersionString)
    }
}

#if RCT_NEW_ARCH_ENABLED
extension OpenWearablesReactNativeModule: NativeOpenWearablesReactNativeSpec { }
#endif

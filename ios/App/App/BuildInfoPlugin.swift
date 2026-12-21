import Foundation
import Capacitor
import os.log
import StoreKit

@objc(BuildInfoPlugin)
public class BuildInfoPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "BuildInfoPlugin"
    public let jsName = "BuildInfoPlugin"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getBuildType", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "log", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getRegion", returnType: CAPPluginReturnPromise)
    ]

    @objc func getBuildType(_ call: CAPPluginCall) {
        #if DEBUG
        call.resolve([
            "buildType": "debug"
        ])
        #else
        call.resolve([
            "buildType": "release"
        ])
        #endif
    }

    @objc func log(_ call: CAPPluginCall) {
        let message = call.getString("message") ?? ""
        let data = call.getObject("data") ?? [:]
        let subsystem = Bundle.main.bundleIdentifier ?? "com.jonatanbjerrekaer.countdown"
        let logger = OSLog(subsystem: subsystem, category: "debug")
        os_log("[DEBUG-PURCHASE] %{public}@ %{public}@",
               log: logger,
               type: .info,
               message,
               String(describing: data))
        call.resolve()
    }

    /// App Store storefront country (ISO alpha-3, e.g. "DNK") plus the device
    /// region (alpha-2) as a fallback. Used to pick public-holiday suggestions.
    @objc func getRegion(_ call: CAPPluginCall) {
        let device: String?
        if #available(iOS 16, *) {
            device = Locale.current.region?.identifier
        } else {
            device = Locale.current.regionCode
        }
        Task {
            let storefront = await Storefront.current?.countryCode
            call.resolve([
                "storefront": storefront as Any,
                "device": device as Any
            ])
        }
    }
}

const {
  withEntitlementsPlist,
  withInfoPlist,
  withAndroidManifest,
  withAppDelegate,
  withPlugins,
} = require('@expo/config-plugins');
const {
  insertContentsInsideObjcFunctionBlock,
  addSwiftImports,
  insertContentsInsideSwiftFunctionBlock,
} = require('@expo/config-plugins/build/ios/codeMod');

const DEFAULT_HEALTH_SHARE =
  'Allow $(PRODUCT_NAME) to read your health data';

const BG_TASK_REFRESH = 'com.openwearables.healthsdk.task.refresh';
const BG_TASK_PROCESS = 'com.openwearables.healthsdk.task.process';
const SWIFT_IMPORT = 'OpenWearablesReactNative';
const SWIFT_RESTORE_CALL =
  'OpenWearablesReactNativeAppDelegateHelper.restoreOnLaunch()';
const SWIFT_BG_HANDLER_CALL =
  'OpenWearablesReactNativeAppDelegateHelper.setBackgroundCompletionHandler(completionHandler)';
const OBJC_RESTORE_CALL =
  '[OpenWearablesReactNativeAppDelegateHelper restoreOnLaunch];';
const OBJC_BG_HANDLER_CALL =
  '[OpenWearablesReactNativeAppDelegateHelper setBackgroundCompletionHandler:completionHandler];';
const OBJC_SWIFT_BRIDGING_IMPORT = `#if __has_include(<OpenWearablesReactNative/OpenWearablesReactNative-Swift.h>)
#import <OpenWearablesReactNative/OpenWearablesReactNative-Swift.h>
#else
#import <open_wearables_react_native/open_wearables_react_native-Swift.h>
#endif`;

function ensureObjcSwiftImport(source) {
  if (source.includes('OpenWearablesReactNative-Swift.h')) {
    return source;
  }

  source = source.replace(
    /#import <OpenWearablesReactNative\/OpenWearablesReactNativeAppDelegateHelper\.h>\n?/g,
    '',
  );

  const importsMatch = source.match(/^(#import[^\n]*\n)+/m);
  if (!importsMatch) {
    return `${OBJC_SWIFT_BRIDGING_IMPORT}\n\n${source}`;
  }

  const insertAt = importsMatch.index + importsMatch[0].length;
  return `${source.slice(0, insertAt)}${OBJC_SWIFT_BRIDGING_IMPORT}\n${source.slice(insertAt)}`;
}

function appendObjcMethodIfMissing(source, methodBody) {
  if (source.includes(methodBody.trim())) {
    return source;
  }
  const endIndex = source.lastIndexOf('@end');
  if (endIndex === -1) {
    return `${source}\n\n${methodBody}\n`;
  }
  return `${source.slice(0, endIndex)}\n\n${methodBody}\n${source.slice(endIndex)}`;
}

function appendSwiftMethodIfMissing(source, methodBody) {
  if (source.includes(methodBody.trim())) {
    return source;
  }
  const closingBraceIndex = source.lastIndexOf('\n}');
  if (closingBraceIndex === -1) {
    return `${source}\n\n${methodBody}\n`;
  }
  return `${source.slice(0, closingBraceIndex)}\n\n${methodBody}\n${source.slice(closingBraceIndex)}`;
}

const withHealthKit = (config, { healthSharePermission } = {}) => {
  // Info.plist: usage description, background modes, BGTask identifiers
  config = withInfoPlist(config, (config) => {
    config.modResults.NSHealthShareUsageDescription =
      healthSharePermission ||
      config.modResults.NSHealthShareUsageDescription ||
      DEFAULT_HEALTH_SHARE;

    const declaredModes = config.modResults.UIBackgroundModes ?? [];
    if (!declaredModes.includes('processing')) {
      config.modResults.UIBackgroundModes = [...declaredModes, 'processing'];
    }

    const bgIdentifiers =
      config.modResults.BGTaskSchedulerPermittedIdentifiers ?? [];
    for (const taskId of [BG_TASK_REFRESH, BG_TASK_PROCESS]) {
      if (!bgIdentifiers.includes(taskId)) {
        bgIdentifiers.push(taskId);
      }
    }
    config.modResults.BGTaskSchedulerPermittedIdentifiers = bgIdentifiers;

    return config;
  });

  // Entitlements: HealthKit capability + background delivery
  config = withEntitlementsPlist(config, (config) => {
    config.modResults['com.apple.developer.healthkit'] = true;
    config.modResults['com.apple.developer.healthkit.background-delivery'] =
      true;

    if (
      !Array.isArray(
        config.modResults['com.apple.developer.healthkit.access'],
      )
    ) {
      config.modResults['com.apple.developer.healthkit.access'] = [];
    }

    return config;
  });

  // AppDelegate: inject restoreOnLaunch() call
  config = withAppDelegate(config, (config) => {
    const { modResults } = config;
    const { language } = modResults;

    if (language !== 'objc' && language !== 'objcpp' && language !== 'swift') {
      throw new Error(
        `Cannot modify the project AppDelegate as it's not in a supported language: ${language}`,
      );
    }

    let source = modResults.contents;

    if (language === 'swift') {
      source = addSwiftImports(source, [SWIFT_IMPORT]);

      if (!source.includes(SWIFT_RESTORE_CALL)) {
        source = insertContentsInsideSwiftFunctionBlock(
          source,
          'application(_:didFinishLaunchingWithOptions:)',
          SWIFT_RESTORE_CALL,
          { position: 'head' },
        );
      }

      if (!source.includes(SWIFT_BG_HANDLER_CALL)) {
        try {
          source = insertContentsInsideSwiftFunctionBlock(
            source,
            'application(_:handleEventsForBackgroundURLSession:completionHandler:)',
            SWIFT_BG_HANDLER_CALL,
            { position: 'head' },
          );
        } catch {
          source = appendSwiftMethodIfMissing(
            source,
            `override func application(
  _ application: UIApplication,
  handleEventsForBackgroundURLSession identifier: String,
  completionHandler: @escaping () -> Void
) {
  OpenWearablesReactNativeAppDelegateHelper.setBackgroundCompletionHandler(completionHandler)
}`,
          );
        }
      }
    } else {
      source = ensureObjcSwiftImport(source);

      if (!source.includes(OBJC_RESTORE_CALL)) {
        source = insertContentsInsideObjcFunctionBlock(
          source,
          'application didFinishLaunchingWithOptions:',
          OBJC_RESTORE_CALL,
          { position: 'head' },
        );
      }

      if (!source.includes(OBJC_BG_HANDLER_CALL)) {
        try {
          source = insertContentsInsideObjcFunctionBlock(
            source,
            'application handleEventsForBackgroundURLSession:completionHandler:',
            OBJC_BG_HANDLER_CALL,
            { position: 'head' },
          );
        } catch {
          source = appendObjcMethodIfMissing(
            source,
            `- (void)application:(UIApplication *)application
handleEventsForBackgroundURLSession:(NSString *)identifier
  completionHandler:(void (^)(void))completionHandler
{
  [OpenWearablesReactNativeAppDelegateHelper setBackgroundCompletionHandler:completionHandler];
}`,
          );
        }
      }
    }

    modResults.contents = source;
    return config;
  });

  return config;
};

const withHealthConnect = (config) => {
  return withAndroidManifest(config, async (config) => {
    const androidManifest = config.modResults.manifest;

    androidManifest.application[0].activity[0]['intent-filter'].push({
      action: [
        {
          $: {
            'android:name':
              'androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE',
          },
        },
      ],
    });

    return config;
  });
};

module.exports = (config, props = {}) =>
  withPlugins(config, [
    [withHealthKit, props],
    [withHealthConnect],
  ]);

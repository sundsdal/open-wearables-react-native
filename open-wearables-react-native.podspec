require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "open-wearables-react-native"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = package["homepage"]
  s.license      = package["license"]
  s.authors      = package["author"]
  s.source       = { :git => package["repository"]["url"], :tag => s.version }

  s.platforms    = { :ios => "18.0" }
  s.swift_version = "5.9"

  s.source_files = "ios/**/*.{h,m,mm,swift}"

  s.dependency "OpenWearablesHealthCore"

  s.frameworks = "HealthKit", "BackgroundTasks"

  install_modules_dependencies(s)
end

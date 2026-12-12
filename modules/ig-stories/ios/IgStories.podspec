Pod::Spec.new do |s|
  s.name           = 'IgStories'
  s.version        = '1.0.0'
  s.summary        = 'Opens Instagram Stories with a background image'
  s.description    = 'Local module: shares a PNG to Instagram Stories through the pasteboard.'
  s.author         = ''
  s.homepage       = 'https://danzo.app'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = "**/*.{h,m,swift}"
end

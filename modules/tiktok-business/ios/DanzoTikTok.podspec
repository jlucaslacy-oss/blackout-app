Pod::Spec.new do |s|
  s.name           = 'DanzoTikTok'
  s.version        = '1.0.0'
  s.summary        = 'TikTok App Events SDK for Danzo (installs and signups)'
  s.description    = 'Local module: starts the TikTok Business SDK and sends the Registration event.'
  s.author         = ''
  s.homepage       = 'https://danzo.app'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.dependency 'TikTokBusinessSDK', '~> 1.7.2'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = "**/*.{h,m,swift}"
end

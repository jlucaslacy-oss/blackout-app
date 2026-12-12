Pod::Spec.new do |s|
  s.name           = 'FaceCheck'
  s.version        = '1.0.0'
  s.summary        = 'Finds faces in a photo on the device'
  s.description    = 'Local module: Apple Vision face rectangles for the profile photo step. The photo never leaves the phone.'
  s.author         = ''
  s.homepage       = 'https://danzo.app'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'Vision'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = "**/*.{h,m,swift}"
end

// Xcode 27.2 no longer compiles one line of expo-modules-jsi 56.0.10 (a C
// function pointer inside a ternary). Same behaviour, written as two calls.
// Runs after npm install; does nothing if the line already changed.
const fs = require("fs");
const f = require("path").join(__dirname, "../node_modules/expo-modules-jsi/apple/Sources/ExpoModulesJSI/Runtime/JavaScriptRuntime.swift");
const bad = `    let callbacks = expo.HostObjectCallbacks(
      context, getter, set == nil ? nil : setter, propertyNamesGetter, deallocate)
`;
const good = `    let callbacks: expo.HostObjectCallbacks
    if set == nil {
      callbacks = expo.HostObjectCallbacks(context, getter, nil, propertyNamesGetter, deallocate)
    } else {
      callbacks = expo.HostObjectCallbacks(context, getter, setter, propertyNamesGetter, deallocate)
    }
`;
if (fs.existsSync(f)) {
  const s = fs.readFileSync(f, "utf8");
  if (s.includes(bad)) fs.writeFileSync(f, s.replace(bad, good));
}

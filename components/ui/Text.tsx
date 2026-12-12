import { createContext, forwardRef, useContext } from "react";
import {
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from "react-native";
import { type } from "../theme";

// Route B type everywhere: every Text and TextInput in the app uses these
// instead of react-native's, so the whole app gets Instrument Sans by weight
// (and titles that set fontFamily: type.serif keep it).
const FAMILY: Record<string, string> = {
  "100": type.sans,
  "200": type.sans,
  "300": type.sans,
  "400": type.sans,
  normal: type.sans,
  "500": type.sansMedium,
  "600": type.sansSemi,
  "700": type.sansSemi,
  "800": type.sansSemi,
  "900": type.sansSemi,
  bold: type.sansSemi,
};

// Nested Text inherits its parent's font unless it sets its own weight
const InsideText = createContext(false);

function withFont(style: TextProps["style"], nested: boolean): TextProps["style"] {
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  if (flat.fontFamily) return style;
  if (nested && flat.fontWeight == null) return style;
  const family = FAMILY[String(flat.fontWeight ?? "400")] ?? type.sans;
  // Custom fonts carry their own weight; a fontWeight on top makes iOS fall back
  return [style, { fontFamily: family, fontWeight: "normal" }];
}

export const Text = forwardRef<RNText, TextProps>(function Text(props, ref) {
  const nested = useContext(InsideText);
  return (
    <InsideText.Provider value>
      <RNText ref={ref} {...props} style={withFont(props.style, nested)} />
    </InsideText.Provider>
  );
});

export const TextInput = forwardRef<RNTextInput, TextInputProps>(function TextInput(props, ref) {
  return <RNTextInput ref={ref} {...props} style={withFont(props.style, false) as TextInputProps["style"]} />;
});

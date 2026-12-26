// Type files bundled with the editor, keyed by the path the editor sees them at.
import react from "../../node_modules/@types/react/index.d.ts?raw";
import reactGlobal from "../../node_modules/@types/react/global.d.ts?raw";
import propTypes from "../../node_modules/@types/prop-types/index.d.ts?raw";
import csstype from "./types/csstype.d.ts?raw";
import reactNative from "./types/react-native.d.ts?raw";
import jest from "./types/jest.d.ts?raw";
import libraries from "./types/libraries.d.ts?raw";

// React Native has no HTML tags, so don't suggest <div> or <button>
const withoutHtmlTags = (types) => types.replace(/interface IntrinsicElements \{\s*\/\/ HTML[^}]*\}/, "interface IntrinsicElements {}");

export default {
  "node_modules/@types/react/index.d.ts": withoutHtmlTags(react),
  "node_modules/@types/react/global.d.ts": reactGlobal,
  "node_modules/@types/prop-types/index.d.ts": propTypes,
  "types/csstype.d.ts": csstype,
  "types/react-native.d.ts": reactNative,
  "types/libraries.d.ts": libraries,
  "types/jest.d.ts": jest,
};

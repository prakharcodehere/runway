// Editor hints for the other packages built into the preview (src/preview/rnShim.js).
declare const __DEV__: boolean;
declare function require(name: string): any;

declare module "react-native-safe-area-context" {
  import * as React from "react";
  import { ViewProps } from "react-native";
  type Edge = "top" | "right" | "bottom" | "left";
  export interface EdgeInsets { top: number; right: number; bottom: number; left: number }
  /** Wrap the app in this once, near the root. */
  export const SafeAreaProvider: React.ComponentType<{ children?: React.ReactNode }>;
  /** Pads its content clear of the notch and home bar. `edges` picks the sides. */
  export const SafeAreaView: React.ComponentType<ViewProps & { edges?: Edge[] }>;
  /** Size in pixels of the unsafe area on each side. */
  export function useSafeAreaInsets(): EdgeInsets;
  export function useSafeAreaFrame(): { x: number; y: number; width: number; height: number };
}

declare module "@react-native-async-storage/async-storage" {
  /** Saves strings on the device. Use JSON.stringify / JSON.parse for objects. */
  const AsyncStorage: {
    /** Resolves to null if nothing is saved under the key. */
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
    removeItem(key: string): Promise<void>;
    clear(): Promise<void>;
    getAllKeys(): Promise<string[]>;
    multiGet(keys: string[]): Promise<[string, string | null][]>;
    multiSet(pairs: [string, string][]): Promise<void>;
    multiRemove(keys: string[]): Promise<void>;
  };
  export default AsyncStorage;
}

declare module "react-native-svg" {
  import * as React from "react";
  type SvgElement = React.ComponentType<{ fill?: string; stroke?: string; strokeWidth?: number | string; opacity?: number; children?: React.ReactNode; [prop: string]: any }>;
  /** Root of a drawing. Set width, height and viewBox. */
  export const Svg: SvgElement;
  export default Svg;
  /** Shape drawn from path commands in `d`. */
  export const Path: SvgElement;
  export const Circle: SvgElement; export const Rect: SvgElement; export const Line: SvgElement; export const Ellipse: SvgElement;
  export const Polygon: SvgElement; export const Polyline: SvgElement; export const Text: SvgElement; export const TSpan: SvgElement;
  /** Groups shapes. */
  export const G: SvgElement;
  export const Defs: SvgElement; export const LinearGradient: SvgElement; export const RadialGradient: SvgElement; export const Stop: SvgElement;
  export const ClipPath: SvgElement; export const Mask: SvgElement; export const Use: SvgElement; export const Symbol: SvgElement; export const Image: SvgElement;
}

declare module "@expo/vector-icons" {
  import * as React from "react";
  /** Icon by name (see icons.expo.fyi). The preview shows a dot in its place. */
  type Icon = React.ComponentType<{ name: string; size?: number; color?: string; style?: any; onPress?: () => void }>;
  export const Ionicons: Icon; export const MaterialIcons: Icon; export const MaterialCommunityIcons: Icon; export const FontAwesome: Icon; export const FontAwesome5: Icon; export const FontAwesome6: Icon;
  export const AntDesign: Icon; export const Feather: Icon; export const Entypo: Icon; export const EvilIcons: Icon; export const Fontisto: Icon; export const Foundation: Icon; export const Octicons: Icon; export const SimpleLineIcons: Icon; export const Zocial: Icon;
}

declare module "expo-status-bar" {
  import * as React from "react";
  /** Sets the colour of the clock and icons. */
  export const StatusBar: React.ComponentType<{ style?: "auto" | "inverted" | "light" | "dark"; hidden?: boolean }>;
}

// Editor hints for "react-native", limited to what the preview supports
// (see src/preview/rnShim.js). The comments show up when hovering in the editor.
declare module "react-native" {
  import * as React from "react";

  type Size = number | `${number}%` | "auto";
  type Align = "flex-start" | "flex-end" | "center" | "stretch" | "baseline";
  type PerspectiveTransform =
    | { perspective: number } | { rotate: string } | { rotateX: string } | { rotateY: string } | { rotateZ: string }
    | { scale: number } | { scaleX: number } | { scaleY: number }
    | { translateX: number | string } | { translateY: number | string } | { skewX: string } | { skewY: string };

  export interface ViewStyle {
    /** Share of the free space this item takes. `flex: 1` fills the parent. */
    flex?: number;
    flexGrow?: number;
    /** Defaults to 0 in React Native (1 on the web). */
    flexShrink?: number;
    flexBasis?: Size;
    /** Main axis. Defaults to "column" in React Native. */
    flexDirection?: "row" | "column" | "row-reverse" | "column-reverse";
    flexWrap?: "wrap" | "nowrap" | "wrap-reverse";
    /** Aligns children along the main axis (vertical by default). */
    justifyContent?: "flex-start" | "flex-end" | "center" | "space-between" | "space-around" | "space-evenly";
    /** Aligns children across the main axis (horizontal by default). */
    alignItems?: Align;
    /** Overrides the parent's alignItems for this item. */
    alignSelf?: "auto" | Align;
    alignContent?: "flex-start" | "flex-end" | "center" | "stretch" | "space-between" | "space-around";
    /** Space between children. */
    gap?: number; rowGap?: number; columnGap?: number;
    width?: Size; height?: Size; minWidth?: Size; maxWidth?: Size; minHeight?: Size; maxHeight?: Size;
    /** Width divided by height, e.g. 16 / 9. */
    aspectRatio?: number | string;
    margin?: Size; marginTop?: Size; marginBottom?: Size; marginLeft?: Size; marginRight?: Size;
    /** Left and right margin. */
    marginHorizontal?: Size;
    /** Top and bottom margin. */
    marginVertical?: Size;
    padding?: Size; paddingTop?: Size; paddingBottom?: Size; paddingLeft?: Size; paddingRight?: Size;
    /** Left and right padding. */
    paddingHorizontal?: Size;
    /** Top and bottom padding. */
    paddingVertical?: Size;
    position?: "absolute" | "relative" | "static";
    top?: Size; bottom?: Size; left?: Size; right?: Size; zIndex?: number;
    display?: "none" | "flex"; overflow?: "visible" | "hidden" | "scroll"; opacity?: number;
    backgroundColor?: string;
    borderRadius?: number; borderTopLeftRadius?: number; borderTopRightRadius?: number; borderBottomLeftRadius?: number; borderBottomRightRadius?: number;
    borderWidth?: number; borderTopWidth?: number; borderBottomWidth?: number; borderLeftWidth?: number; borderRightWidth?: number;
    borderColor?: string; borderTopColor?: string; borderBottomColor?: string; borderLeftColor?: string; borderRightColor?: string;
    borderStyle?: "solid" | "dotted" | "dashed";
    /** iOS shadow. Not drawn in the preview. */
    shadowColor?: string; shadowOffset?: { width: number; height: number }; shadowOpacity?: number; shadowRadius?: number;
    /** Android shadow. Not drawn in the preview. */
    elevation?: number;
    /** Applied in order, e.g. [{ rotate: "45deg" }, { scale: 1.2 }]. */
    transform?: PerspectiveTransform[];
  }
  export interface TextStyle extends ViewStyle {
    color?: string; fontSize?: number; fontFamily?: string; fontStyle?: "normal" | "italic";
    fontWeight?: "normal" | "bold" | "100" | "200" | "300" | "400" | "500" | "600" | "700" | "800" | "900" | number;
    fontVariant?: string[];
    /** In pixels, not a multiplier. */
    lineHeight?: number;
    letterSpacing?: number;
    textAlign?: "auto" | "left" | "right" | "center" | "justify";
    textDecorationLine?: "none" | "underline" | "line-through" | "underline line-through";
    textTransform?: "none" | "uppercase" | "lowercase" | "capitalize";
  }
  export interface ImageStyle extends ViewStyle { resizeMode?: ResizeMode; tintColor?: string }
  type ResizeMode = "cover" | "contain" | "stretch" | "repeat" | "center";
  /** A style, or a nested list of styles where later ones win. */
  export type StyleProp<T> = T | null | undefined | false | "" | ReadonlyArray<StyleProp<T>>;

  type LayoutEvent = { nativeEvent: { layout: { x: number; y: number; width: number; height: number } } };
  /** Lets a component accept a ref. */
  type WithRef<P, H> = React.ForwardRefExoticComponent<P & React.RefAttributes<H>>;
  export interface TextInputHandle { focus(): void; blur(): void; clear(): void; isFocused(): boolean }
  export interface ScrollViewHandle { scrollTo(to: { x?: number; y?: number; animated?: boolean }): void; scrollToEnd(options?: { animated?: boolean }): void }
  export interface FlatListHandle {
    scrollToEnd(options?: { animated?: boolean }): void;
    scrollToOffset(to: { offset: number; animated?: boolean }): void;
    scrollToIndex(to: { index: number; animated?: boolean }): void;
  }
  /** What PanResponder.create gives you to spread onto a view. */
  interface PanHandlers { onPointerDown?: (event: any) => void }

  export interface ViewProps extends PanHandlers { style?: StyleProp<ViewStyle>; children?: React.ReactNode; testID?: string; accessibilityLabel?: string; accessibilityRole?: string;
    /** Called with the size and position, at first and on every change. */
    onLayout?: (event: LayoutEvent) => void;
    pointerEvents?: "auto" | "none";
  }
  export interface TextProps {
    style?: StyleProp<TextStyle>; children?: React.ReactNode; testID?: string; accessibilityLabel?: string; accessibilityRole?: string;
    /** Cuts the text off with "…" after this many lines. */
    numberOfLines?: number;
    onPress?: () => void;
  }
  export interface TextInputProps {
    style?: StyleProp<TextStyle>; value?: string; defaultValue?: string; placeholder?: string; placeholderTextColor?: string;
    /** Called with the new text on every edit. */
    onChangeText?: (text: string) => void;
    /** Called when Return is pressed. */
    onSubmitEditing?: (event: { nativeEvent: { text: string } }) => void;
    /** Called for each key, including "Backspace". */
    onKeyPress?: (event: { nativeEvent: { key: string } }) => void;
    onFocus?: () => void; onBlur?: () => void; selectTextOnFocus?: boolean;
    /** Hides the text, for passwords. */
    secureTextEntry?: boolean;
    keyboardType?: "default" | "numeric" | "number-pad" | "decimal-pad" | "email-address" | "phone-pad" | "url";
    autoCapitalize?: "none" | "sentences" | "words" | "characters"; autoCorrect?: boolean; autoFocus?: boolean;
    multiline?: boolean; maxLength?: number; editable?: boolean; returnKeyType?: "done" | "go" | "next" | "search" | "send";
    testID?: string; accessibilityLabel?: string;
  }
  export interface ImageProps { style?: StyleProp<ImageStyle>; source: { uri: string } | number; resizeMode?: ResizeMode; onLoad?: () => void; onError?: (error: any) => void; onLoadEnd?: () => void; testID?: string; accessibilityLabel?: string }
  export interface ScrollEvent { nativeEvent: { contentOffset: { x: number; y: number }; contentSize: { width: number; height: number }; layoutMeasurement: { width: number; height: number } } }
  export interface ScrollViewProps extends ViewProps {
    horizontal?: boolean;
    /** Stops on each child, like pages. */
    pagingEnabled?: boolean; scrollEnabled?: boolean;
    /** Pull-to-refresh: `<RefreshControl refreshing onRefresh />`. */
    refreshControl?: React.ReactElement;
    /** Styles the inner content; `style` styles the scrolling window. */
    contentContainerStyle?: StyleProp<ViewStyle>;
    onScroll?: (event: ScrollEvent) => void;
    showsHorizontalScrollIndicator?: boolean; showsVerticalScrollIndicator?: boolean; keyboardShouldPersistTaps?: "always" | "never" | "handled"; scrollEventThrottle?: number;
  }
  type Slot = React.ComponentType<any> | React.ReactElement | null;
  interface ListProps {
    style?: StyleProp<ViewStyle>; contentContainerStyle?: StyleProp<ViewStyle>;
    ListHeaderComponent?: Slot; ListFooterComponent?: Slot;
    /** Shown when there are no items. */
    ListEmptyComponent?: Slot;
    ItemSeparatorComponent?: React.ComponentType<any> | null;
    /** Called when scrolling nears the end; use it to load the next page. */
    onEndReached?: (info: { distanceFromEnd: number }) => void;
    /** How near the end, in screen lengths. Defaults to 0.5. */
    onEndReachedThreshold?: number;
    showsVerticalScrollIndicator?: boolean; showsHorizontalScrollIndicator?: boolean; keyboardShouldPersistTaps?: "always" | "never" | "handled";
    /** Called when the list is pulled down from the top. */
    onRefresh?: () => void;
    /** Shows the spinner while true. */
    refreshing?: boolean;
    refreshControl?: React.ReactElement; onScroll?: (event: ScrollEvent) => void; scrollEnabled?: boolean; scrollEventThrottle?: number;
    /** Changing this re-renders the list. */
    extraData?: any;
    testID?: string;
  }
  export type ListRenderItem<T> = (info: { item: T; index: number }) => React.ReactElement | null;
  export interface FlatListProps<T> extends ListProps {
    data: ReadonlyArray<T> | null | undefined;
    renderItem: ListRenderItem<T>;
    /** Returns a unique, stable key for each item. */
    keyExtractor?: (item: T, index: number) => string;
    horizontal?: boolean;
    /** Lays items out in a grid. */
    numColumns?: number;
    /** Styles each row when numColumns is above 1. */
    columnWrapperStyle?: StyleProp<ViewStyle>;
    /** Starts from the bottom, as in a chat. */
    inverted?: boolean;
  }
  export interface SectionListProps<T, S> extends ListProps {
    sections: ReadonlyArray<S & { data: ReadonlyArray<T> }>;
    renderItem: (info: { item: T; index: number; section: S & { data: ReadonlyArray<T> } }) => React.ReactElement | null;
    renderSectionHeader?: (info: { section: S & { data: ReadonlyArray<T> } }) => React.ReactElement | null;
    keyExtractor?: (item: T, index: number) => string;
  }
  export interface PressableProps extends Omit<ViewProps, "style" | "children"> {
    style?: StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
    children?: React.ReactNode | ((state: { pressed: boolean }) => React.ReactNode);
    onPress?: () => void; onPressIn?: () => void; onPressOut?: () => void; disabled?: boolean;
    /** Called after holding for half a second. */
    onLongPress?: () => void; delayLongPress?: number;
  }
  export interface TouchableOpacityProps extends ViewProps { onPress?: () => void; onLongPress?: () => void; onPressIn?: () => void; onPressOut?: () => void; delayLongPress?: number; activeOpacity?: number; disabled?: boolean }

  /** Basic layout box. Lays children out in a column by default. */
  export const View: WithRef<ViewProps, any>;
  /** Displays text. All text must be inside a Text. */
  export const Text: WithRef<TextProps, any>;
  export type TextInput = TextInputHandle;
  /** Text field. A ref gives you focus() and blur(). */
  export const TextInput: WithRef<TextInputProps, TextInputHandle>;
  /** Image from `{ uri }`. Remote images need a width and height. */
  export const Image: React.ComponentType<ImageProps>;
  /** Image with children on top. */
  export const ImageBackground: React.ComponentType<ImageProps & { children?: React.ReactNode }>;
  export type ScrollView = ScrollViewHandle;
  /** Scrolls its children. Renders all of them at once; use FlatList for long lists. */
  export const ScrollView: WithRef<ScrollViewProps, ScrollViewHandle>;
  export type FlatList<T = any> = FlatListHandle;
  /** List for long data. On a device it renders only the visible rows. */
  export function FlatList<T = any>(props: FlatListProps<T> & { ref?: React.Ref<FlatListHandle> }): React.ReactElement | null;
  /** List with grouped sections and headers. */
  export function SectionList<T = any, S = {}>(props: SectionListProps<T, S>): React.ReactElement | null;
  /** Pressable area. `style` can be a function of `{ pressed }`. */
  export const Pressable: WithRef<PressableProps, any>;
  /** Button that fades while pressed. */
  export const TouchableOpacity: WithRef<TouchableOpacityProps, any>;
  /** Simple platform button. For your own styling use Pressable. */
  export const Button: React.ComponentType<{ title: string; onPress?: () => void; color?: string; disabled?: boolean; accessibilityLabel?: string; testID?: string }>;
  export const TouchableHighlight: React.ComponentType<TouchableOpacityProps & { underlayColor?: string }>;
  export const TouchableWithoutFeedback: React.ComponentType<TouchableOpacityProps>;
  /** On/off toggle. */
  export const Switch: React.ComponentType<{ testID?: string; accessibilityLabel?: string; value?: boolean; onValueChange?: (value: boolean) => void; disabled?: boolean; trackColor?: { false?: string; true?: string }; thumbColor?: string; style?: StyleProp<ViewStyle> }>;
  /** Keeps content clear of the status bar and notch. */
  export const SafeAreaView: React.ComponentType<ViewProps>;
  /** Moves content up when the keyboard opens. */
  export const KeyboardAvoidingView: React.ComponentType<ViewProps & { behavior?: "height" | "position" | "padding"; keyboardVerticalOffset?: number }>;
  /** Shows content above the whole screen. */
  export const Modal: React.ComponentType<{ visible?: boolean; transparent?: boolean; animationType?: "none" | "slide" | "fade"; onRequestClose?: () => void; children?: React.ReactNode }>;
  /** Loading spinner. */
  export const ActivityIndicator: React.ComponentType<{ size?: "small" | "large" | number; color?: string; style?: StyleProp<ViewStyle> }>;
  export const StatusBar: React.ComponentType<{ barStyle?: "default" | "light-content" | "dark-content"; backgroundColor?: string; hidden?: boolean }>;

  export const StyleSheet: {
    /** Defines named styles, e.g. `const styles = StyleSheet.create({ box: { flex: 1 } })`. */
    create<T extends { [name: string]: ViewStyle | TextStyle | ImageStyle }>(styles: T & { [name: string]: ViewStyle | TextStyle | ImageStyle }): T;
    /** Merges a list of styles into one. */
    flatten(style: any): any;
    /** The thinnest visible line. */
    hairlineWidth: number;
    /** Fills the parent with position: absolute. */
    absoluteFill: ViewStyle; absoluteFillObject: ViewStyle;
  };
  export const Platform: {
    /** "web" in the preview; "ios" or "android" on a device. */
    OS: "ios" | "android" | "web"; Version: number | string;
    /** Picks a value for the current platform. */
    select<T>(options: { ios?: T; android?: T; web?: T; default?: T }): T;
  };
  type WindowSize = { width: number; height: number; scale: number; fontScale: number };
  /** Window size, read once. Prefer useWindowDimensions, which updates. */
  export const Dimensions: { get(dim: "window" | "screen"): WindowSize; addEventListener(event: "change", handler: (dims: { window: WindowSize; screen: WindowSize }) => void): { remove(): void } };
  /** Current window size. Re-renders when it changes, such as when a Fold opens. */
  export function useWindowDimensions(): WindowSize;
  /** The system theme. Always "dark" in the preview. */
  export function useColorScheme(): "light" | "dark" | null;
  /** Pull-to-refresh spinner, for the refreshControl prop. In the preview, drag down with the mouse. */
  export const RefreshControl: React.ComponentType<{ refreshing: boolean; onRefresh?: () => void; tintColor?: string; colors?: string[] }>;

  /** Movement since the gesture began. */
  export interface PanResponderGestureState { /** Distance moved. */ dx: number; dy: number; /** Speed in pixels per ms. */ vx: number; vy: number; /** Latest position. */ moveX: number; moveY: number; /** Starting position. */ x0: number; y0: number; numberActiveTouches: number; stateID: number }
  type PanEvent = { nativeEvent: { pageX: number; pageY: number; locationX: number; locationY: number; timestamp: number } };
  type PanCallback = (event: PanEvent, gesture: PanResponderGestureState) => void;
  type PanQuestion = (event: PanEvent, gesture: PanResponderGestureState) => boolean;
  /** Tracks drags and swipes. Create it once (useRef) and spread `panHandlers` onto a View. */
  export const PanResponder: {
    create(config: {
      /** Return true to take the gesture as soon as the finger lands. */
      onStartShouldSetPanResponder?: PanQuestion; onStartShouldSetPanResponderCapture?: PanQuestion;
      /** Return true to take the gesture once the finger moves. */
      onMoveShouldSetPanResponder?: PanQuestion; onMoveShouldSetPanResponderCapture?: PanQuestion;
      onPanResponderGrant?: PanCallback; onPanResponderMove?: PanCallback;
      /** The finger was lifted. */
      onPanResponderRelease?: PanCallback;
      /** The system took the gesture away. */
      onPanResponderTerminate?: PanCallback; onPanResponderTerminationRequest?: PanQuestion;
    }): { panHandlers: PanHandlers };
  };

  type EasingFunction = (t: number) => number;
  interface InterpolationConfig { inputRange: number[]; outputRange: number[] | string[]; easing?: EasingFunction; extrapolate?: "extend" | "clamp"; extrapolateLeft?: "extend" | "clamp"; extrapolateRight?: "extend" | "clamp" }
  interface AnimatedNode { /** Maps this value to another range, e.g. 0–1 to "0deg"–"360deg". */ interpolate(config: InterpolationConfig): AnimatedNode }
  class AnimatedValue implements AnimatedNode {
    constructor(value: number);
    interpolate(config: InterpolationConfig): AnimatedNode;
    /** Jumps to a value, stopping any animation. */
    setValue(value: number): void;
    setOffset(offset: number): void; flattenOffset(): void; extractOffset(): void;
    addListener(callback: (state: { value: number }) => void): string; removeListener(id: string): void; removeAllListeners(): void;
    stopAnimation(callback?: (value: number) => void): void;
  }
  class AnimatedValueXY {
    constructor(value?: { x: number; y: number });
    x: AnimatedValue; y: AnimatedValue;
    setValue(value: { x: number; y: number }): void; setOffset(offset: { x: number; y: number }): void;
    flattenOffset(): void; extractOffset(): void; stopAnimation(): void;
    /** For `transform`. */
    getTranslateTransform(): any[]; getLayout(): any;
  }
  interface CompositeAnimation { start(callback?: (result: { finished: boolean }) => void): void; stop(): void; reset(): void }
  type XY = { x: number; y: number };
  type Moving = AnimatedValue | AnimatedValueXY;
  type AnimatedProps<P> = Omit<P, "style"> & { style?: any };
  /** Animations. Keep values in useRef: `useRef(new Animated.Value(0)).current`. */
  export namespace Animated {
    export { AnimatedValue as Value, AnimatedValueXY as ValueXY };
    export const View: WithRef<AnimatedProps<ViewProps>, any>;
    export const Text: WithRef<AnimatedProps<TextProps>, any>;
    export const Image: React.ComponentType<AnimatedProps<ImageProps>>;
    export const ScrollView: WithRef<AnimatedProps<ScrollViewProps>, ScrollViewHandle>;
    export const FlatList: React.ComponentType<AnimatedProps<FlatListProps<any>> & { ref?: any }>;
    export function createAnimatedComponent(component: any): React.ComponentType<any>;
    /** Animates over a fixed duration (500 ms by default). Call .start(). */
    export function timing(value: Moving, config: { toValue: number | XY | AnimatedNode; duration?: number; delay?: number; easing?: EasingFunction; useNativeDriver: boolean }): CompositeAnimation;
    /** Animates with a bounce. Call .start(). */
    export function spring(value: Moving, config: { toValue: number | XY | AnimatedNode; friction?: number; tension?: number; stiffness?: number; damping?: number; mass?: number; velocity?: number | XY; delay?: number; useNativeDriver: boolean }): CompositeAnimation;
    /** Slows to a stop from a starting speed. */
    export function decay(value: Moving, config: { velocity: number | XY; deceleration?: number; useNativeDriver: boolean }): CompositeAnimation;
    export function delay(ms: number): CompositeAnimation;
    /** One after another. */
    export function sequence(animations: CompositeAnimation[]): CompositeAnimation;
    /** All together. */
    export function parallel(animations: CompositeAnimation[]): CompositeAnimation;
    /** All together, each starting `ms` after the last. */
    export function stagger(ms: number, animations: CompositeAnimation[]): CompositeAnimation;
    /** Repeats, forever by default. */
    export function loop(animation: CompositeAnimation, config?: { iterations?: number }): CompositeAnimation;
    /** Copies event fields into animated values. */
    export function event(mapping: any[], config?: { listener?: (...args: any[]) => void; useNativeDriver: boolean }): (...args: any[]) => void;
    export function add(a: AnimatedNode | number, b: AnimatedNode | number): AnimatedNode;
    export function subtract(a: AnimatedNode | number, b: AnimatedNode | number): AnimatedNode;
    export function multiply(a: AnimatedNode | number, b: AnimatedNode | number): AnimatedNode;
    export function divide(a: AnimatedNode | number, b: AnimatedNode | number): AnimatedNode;
  }
  export const Easing: {
    linear: EasingFunction; ease: EasingFunction; quad: EasingFunction; cubic: EasingFunction; sin: EasingFunction; circle: EasingFunction; exp: EasingFunction; bounce: EasingFunction;
    poly(n: number): EasingFunction; back(s?: number): EasingFunction; elastic(bounciness?: number): EasingFunction; bezier(x1: number, y1: number, x2: number, y2: number): EasingFunction;
    in(easing: EasingFunction): EasingFunction; out(easing: EasingFunction): EasingFunction; inOut(easing: EasingFunction): EasingFunction;
  };
  export const Alert: {
    /** Shows a dialog. The preview always presses the first button. */
    alert(title: string, message?: string, buttons?: Array<{ text: string; onPress?: () => void; style?: "default" | "cancel" | "destructive" }>): void;
  };
  export const Linking: { openURL(url: string): any; canOpenURL(url: string): Promise<boolean> };
  export const Keyboard: { /** Closes the keyboard. */ dismiss(): void; addListener(event: string, callback: (event: any) => void): { remove(): void } };
}

import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { hslToHex } from "../../lib/theme";

const thumbRadius = 13;
const bands = Array.from({ length: 72 }, (_, index) => hslToHex(index * 5));
const clampHue = (hue: number) => Math.max(0, Math.min(360, Math.round(hue)));

type Props = {
  label: string;
  value: number;
  onChange: (hue: number) => void;
  onDraggingChange: (dragging: boolean) => void;
};

export function HueSlider({ label, value, onChange, onDraggingChange }: Props) {
  const [width, setWidth] = useState(0);
  const origin = useRef<number | null>(null);
  const travel = Math.max(0, width - 2 * thumbRadius);
  const hue = clampHue(value);

  function selectAt(x: number) {
    if (travel > 0) onChange(clampHue(((x - thumbRadius) / travel) * 360));
  }

  function endDrag() {
    origin.current = null;
    onDraggingChange(false);
  }

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 360, now: hue }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === "increment") onChange(clampHue(hue + 5));
        if (nativeEvent.actionName === "decrement") onChange(clampHue(hue - 5));
      }}
      style={styles.target}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      onStartShouldSetResponder={() => travel > 0}
      onResponderGrant={({ nativeEvent }) => {
        // All visual children ignore touches, so locationX is relative to the full control.
        origin.current = nativeEvent.pageX - nativeEvent.locationX;
        onDraggingChange(true);
        selectAt(nativeEvent.locationX);
      }}
      onResponderMove={({ nativeEvent }) => {
        if (origin.current !== null) selectAt(nativeEvent.pageX - origin.current);
      }}
      onResponderTerminationRequest={() => false}
      onResponderRelease={endDrag}
      onResponderTerminate={endDrag}
    >
      <View pointerEvents="none" style={styles.track}>
        {bands.map(color => <View key={color} style={[styles.band, { backgroundColor: color }]} />)}
      </View>
      <View
        pointerEvents="none"
        style={[styles.thumb, { left: (travel * hue) / 360, backgroundColor: hslToHex(value) }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  target: { height: 48, justifyContent: "center" },
  track: {
    marginHorizontal: thumbRadius,
    height: 16,
    borderRadius: 8,
    overflow: "hidden",
    flexDirection: "row",
  },
  band: { flex: 1 },
  thumb: {
    position: "absolute",
    top: 24 - thumbRadius,
    width: 2 * thumbRadius,
    height: 2 * thumbRadius,
    borderRadius: thumbRadius,
    borderWidth: 3,
    borderColor: "#fff",
  },
});

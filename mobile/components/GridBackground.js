import React, { useMemo } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import { useTheme } from '../context/ThemeContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

/**
 * GridBackground
 *
 * Pigify cyber grid mesh + ambient radial glows.
 * Matches the web AuthPro.css (.pigify-grid-mesh) exactly.
 * Adapts dynamically to light and dark theme mode.
 */
function GridBackground({ gridSize = 64, style }) {
  const { colors, isDark } = useTheme();
  const W = SCREEN_WIDTH;
  const H = SCREEN_HEIGHT;

  const vCount = useMemo(() => Math.ceil(W / gridSize) + 1, [W, gridSize]);
  const hCount = useMemo(() => Math.ceil(H / gridSize) + 1, [H, gridSize]);

  const lineColor = 'rgba(202, 138, 4, 0.08)';

  const vLines = useMemo(
    () =>
      Array.from({ length: vCount }).map((_, i) => (
        <View key={`v${i}`} style={[styles.vLine, { left: i * gridSize, backgroundColor: lineColor }]} />
      )),
    [vCount, gridSize, lineColor]
  );

  const hLines = useMemo(
    () =>
      Array.from({ length: hCount }).map((_, i) => (
        <View key={`h${i}`} style={[styles.hLine, { top: i * gridSize, backgroundColor: lineColor }]} />
      )),
    [hCount, gridSize, lineColor]
  );

  return (
    <View
      style={[styles.root, { backgroundColor: colors.bgDeep }, style]}
      renderToHardwareTextureAndroid={true}
      shouldRasterizeIOS={true}
    >
      {/* ── Vertical grid lines ── */}
      {vLines}

      {/* ── Horizontal grid lines ── */}
      {hLines}

      {/* ── Ambient sunlit Luna La Union gold halos ── */}
      <View
        style={[
          styles.glowTopLeft,
          { backgroundColor: 'rgba(250, 204, 21, 0.22)' },
        ]}
      />
      <View
        style={[
          styles.glowTopRight,
          { backgroundColor: 'rgba(234, 179, 8, 0.14)' },
        ]}
      />
      <View
        style={[
          styles.glowBottomCenter,
          { backgroundColor: 'rgba(253, 224, 71, 0.16)' },
        ]}
      />
    </View>
  );
}

export default React.memo(GridBackground);

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    pointerEvents: 'none',
  },
  vLine: {
    position: 'absolute',
    top: 0,
    height: SCREEN_HEIGHT,
    width: 1,
  },
  hLine: {
    position: 'absolute',
    left: 0,
    width: SCREEN_WIDTH,
    height: 1,
  },
  glowTopLeft: {
    position: 'absolute',
    top: -80,
    left: -80,
    width: 320,
    height: 320,
    borderRadius: 160,
  },
  glowTopRight: {
    position: 'absolute',
    top: 20,
    right: -80,
    width: 260,
    height: 260,
    borderRadius: 130,
  },
  glowBottomCenter: {
    position: 'absolute',
    bottom: -80,
    alignSelf: 'center',
    width: 340,
    height: 340,
    borderRadius: 170,
  },
});

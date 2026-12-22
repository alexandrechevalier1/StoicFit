import { StyleSheet, Text, View } from 'react-native';
import { useThemeColors } from '../../theme/useThemeColors';

export type BarDatum = {
  key: string;
  label: string;
  value: number;
  color?: string;
  emphasized?: boolean;
};

export default function BarChart({
  data,
  maxValue,
  height = 120,
  showValues = false,
  showLabels = true,
  minSlots = 6,
  formatValue,
}: {
  data: BarDatum[];
  maxValue: number;
  height?: number;
  showValues?: boolean;
  showLabels?: boolean;
  /** Nombre minimal de colonnes : avec peu de données, les barres restent à gauche à taille normale. */
  minSlots?: number;
  formatValue?: (value: number) => string;
}) {
  const colors = useThemeColors();
  const hasEmphasis = data.some((item) => item.emphasized);
  const slotWidth = `${100 / Math.max(minSlots, data.length)}%` as const;

  return (
    <View style={styles.chartRow}>
      {data.map((item) => {
        const ratio = maxValue > 0 ? item.value / maxValue : 0;
        const barHeight = item.value > 0 ? Math.max(4, Math.round(ratio * height)) : 2;
        const isDimmed = hasEmphasis && !item.emphasized;

        return (
          <View key={item.key} style={[styles.barColumn, { width: slotWidth }]}>
            {showValues ? (
              <Text
                numberOfLines={1}
                style={[styles.barValue, { color: item.value > 0 ? colors.text : 'transparent' }]}
              >
                {formatValue ? formatValue(item.value) : String(item.value)}
              </Text>
            ) : null}
            <View style={[styles.barArea, { height }]}>
              <View
                style={[
                  styles.barFill,
                  {
                    height: barHeight,
                    backgroundColor: item.value > 0 ? (item.color ?? colors.primary) : colors.cardMuted,
                    opacity: isDimmed ? 0.4 : 1,
                  },
                ]}
              />
            </View>
            {showLabels ? (
              <Text numberOfLines={1} style={[styles.barLabel, { color: colors.subtleText }]}>
                {item.label}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chartRow: { flexDirection: 'row', alignItems: 'flex-end' },
  barColumn: { alignItems: 'center', paddingHorizontal: 3 },
  barArea: { width: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  barFill: { width: '100%', maxWidth: 28, borderRadius: 4 },
  barValue: { fontSize: 10, fontWeight: '600', marginBottom: 4, fontVariant: ['tabular-nums'] },
  barLabel: { fontSize: 10, marginTop: 4 },
});

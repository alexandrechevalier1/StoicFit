import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useThemeColors } from '../../theme/useThemeColors';
import { radius, typography } from '../../theme/tokens';

type Props<T extends string | number> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/** Choix unique parmi quelques options, sur une seule ligne. */
export default function Segmented<T extends string | number>({ options, value, onChange }: Props<T>) {
  const colors = useThemeColors();

  return (
    <View style={[styles.track, { backgroundColor: colors.cardMuted }]} accessibilityRole="radiogroup">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            style={[styles.segment, active && [styles.active, { backgroundColor: colors.card }]]}
          >
            <Text style={[typography.captionStrong, { color: active ? colors.text : colors.subtleText }]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: radius.md, padding: 3 },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 36, borderRadius: radius.sm },
  active: {
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
});

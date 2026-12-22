import { Pressable, StyleSheet, Text } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useThemeColors } from '../../theme/useThemeColors';
import { radius, spacing, typography } from '../../theme/tokens';
import type { IconName } from './IconButton';

type Props = {
  label: string;
  selected?: boolean;
  icon?: IconName;
  onPress: () => void;
};

/** Pastille de filtre, activable. */
export default function Chip({ label, selected = false, icon, onPress }: Props) {
  const colors = useThemeColors();
  const contentColor = selected ? colors.onPrimary : colors.text;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      hitSlop={4}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: selected ? colors.primary : colors.cardMuted },
        pressed && { opacity: 0.7 },
      ]}
    >
      {icon ? <Ionicons name={icon} size={16} color={contentColor} /> : null}
      <Text style={[typography.captionStrong, { color: contentColor }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
});

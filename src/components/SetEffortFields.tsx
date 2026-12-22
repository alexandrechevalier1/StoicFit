import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useThemeColors } from '../theme/useThemeColors';
import { radius, spacing, TOUCH_TARGET, typography } from '../theme/tokens';

type Props = {
  rir: number | undefined;
  onRirChange: (rir: number | undefined) => void;
  isWarmup: boolean;
  onWarmupChange: (isWarmup: boolean) => void;
};

const RIR_OPTIONS = [0, 1, 2, 3, 4, 5];

/** Champs facultatifs d'une série : répétitions en réserve et échauffement. */
export default function SetEffortFields({ rir, onRirChange, isWarmup, onWarmupChange }: Props) {
  const colors = useThemeColors();

  return (
    <View style={styles.container}>
      {isWarmup ? null : (
        <View style={styles.group}>
          <Text style={[typography.captionStrong, { color: colors.text }]}>
            Répétitions en réserve (RIR)
            <Text style={[typography.caption, { color: colors.subtleText }]}> · facultatif, 0 = échec</Text>
          </Text>
          <View style={styles.options}>
            {RIR_OPTIONS.map((option) => {
              const selected = option === rir;
              return (
                <Pressable
                  key={option}
                  // Un second appui efface la réponse.
                  onPress={() => onRirChange(selected ? undefined : option)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={option === 0 ? '0 répétition en réserve, échec' : `${option === 5 ? '5 ou plus' : option} en réserve`}
                  style={[styles.option, { backgroundColor: selected ? colors.primary : colors.cardMuted }]}
                >
                  <Text style={[typography.number, { color: selected ? colors.onPrimary : colors.text }]}>
                    {option === 5 ? '5+' : option}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
      <Pressable
        onPress={() => onWarmupChange(!isWarmup)}
        accessibilityRole="switch"
        accessibilityState={{ checked: isWarmup }}
        accessibilityLabel="Série d'échauffement"
        style={styles.warmup}
      >
        <View style={styles.flex}>
          <Text style={[typography.captionStrong, { color: colors.text }]}>Série d’échauffement</Text>
          <Text style={[typography.caption, { color: colors.subtleText }]}>Exclue des records et des statistiques</Text>
        </View>
        <Switch
          value={isWarmup}
          onValueChange={onWarmupChange}
          trackColor={{ false: colors.cardMuted, true: colors.primary }}
          thumbColor={colors.card}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  flex: { flex: 1 },
  group: { gap: spacing.sm },
  options: { flexDirection: 'row', gap: spacing.sm },
  option: { flex: 1, height: TOUCH_TARGET, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  warmup: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: TOUCH_TARGET },
});

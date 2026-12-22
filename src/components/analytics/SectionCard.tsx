import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useThemeColors } from '../../theme/useThemeColors';
import { radius, spacing, typography } from '../../theme/tokens';

export default function SectionCard({ title, caption, children }: { title: string; caption?: string; children: ReactNode }) {
  const colors = useThemeColors();

  return (
    <View style={[styles.sectionCard, { backgroundColor: colors.card }]}>
      <View style={styles.sectionHeader}>
        <Text style={[typography.headline, { color: colors.text }]}>{title}</Text>
        {caption ? <Text style={[typography.caption, { color: colors.subtleText }]}>{caption}</Text> : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionCard: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  sectionHeader: { gap: 2 },
});

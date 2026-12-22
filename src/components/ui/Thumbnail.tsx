import { Image, Pressable, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useThemeColors } from '../../theme/useThemeColors';
import { radius } from '../../theme/tokens';
import type { IconName } from './IconButton';

type Props = {
  imageUri?: string;
  /** Image embarquée affichée quand l'utilisateur n'a pas choisi de photo. */
  fallbackImage?: ImageSourcePropType;
  /** Icône affichée quand il n'y a pas de photo. */
  fallbackIcon: IconName;
  size?: number;
  /** En mode édition : affiche un badge appareil photo et rend la vignette cliquable. */
  editable?: boolean;
  onPress?: () => void;
};

export default function Thumbnail({ imageUri, fallbackImage, fallbackIcon, size = 48, editable, onPress }: Props) {
  const colors = useThemeColors();
  const source = imageUri ? { uri: imageUri } : fallbackImage;

  return (
    <Pressable
      onPress={onPress}
      disabled={!editable}
      accessibilityRole={editable ? 'button' : 'image'}
      accessibilityLabel={editable ? 'Changer la photo' : undefined}
      style={[
        styles.container,
        { width: size, height: size, backgroundColor: colors.primarySoft },
      ]}
    >
      {source ? (
        <Image source={source} style={styles.image} resizeMethod="resize" />
      ) : (
        <Ionicons name={fallbackIcon} size={Math.round(size * 0.46)} color={colors.primary} />
      )}

      {editable ? (
        <View style={[styles.badge, { backgroundColor: colors.primary, borderColor: colors.card }]}>
          <Ionicons name="camera" size={11} color={colors.onPrimary} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: '100%', height: '100%', borderRadius: radius.md },
  badge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

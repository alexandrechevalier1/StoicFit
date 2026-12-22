import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { getExerciseMedia, type ExerciseMedia } from '../../media/exerciseMedia';
import { useThemeColors } from '../../theme/useThemeColors';
import { radius, spacing, typography } from '../../theme/tokens';

const HOLD_MS = 800;
const FADE_MS = 450;

type Props = { catalogId: string; name: string };

/** Exécution de l'exercice, ou une mention claire quand aucun média n'existe. */
export default function ExerciseAnimation({ catalogId, name }: Props) {
  const colors = useThemeColors();
  const media = getExerciseMedia(catalogId);

  if (!media) {
    return (
      <View style={[styles.frame, styles.empty, { backgroundColor: colors.card }]}>
        <Ionicons name="image-outline" size={32} color={colors.subtleText} />
        <Text style={[typography.caption, { color: colors.subtleText }]}>Pas encore d’animation pour cet exercice</Text>
      </View>
    );
  }

  if (media.kind === 'animated') {
    return (
      <View style={[styles.frame, { backgroundColor: colors.card }]}>
        <Image source={media.source} style={styles.image} resizeMode="contain" accessibilityLabel={`Exécution : ${name}`} />
      </View>
    );
  }

  return <FrameLoop key={catalogId} media={media} name={name} />;
}

/** Fondu en boucle entre la position de départ et la position d'arrivée. */
function FrameLoop({ media, name }: { media: Extract<ExerciseMedia, { kind: 'frames' }>; name: string }) {
  const colors = useThemeColors();
  const [isPlaying, setIsPlaying] = useState(true);
  const progress = useRef(new Animated.Value(0)).current;

  // « Réduire les animations » activé sur le téléphone : on démarre en pause.
  useEffect(() => {
    let isMounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((isReduced) => {
      if (isMounted && isReduced) setIsPlaying(false);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    progress.setValue(0);
    const fade = (toValue: number) =>
      Animated.timing(progress, {
        toValue,
        delay: HOLD_MS,
        duration: FADE_MS,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      });
    const loop = Animated.loop(Animated.sequence([fade(1), fade(0)]));
    loop.start();
    return () => loop.stop();
  }, [isPlaying, progress]);

  return (
    <Pressable
      onPress={() => setIsPlaying((v) => !v)}
      accessibilityRole="button"
      accessibilityLabel={`Exécution : ${name}. ${isPlaying ? 'Mettre en pause' : 'Lire l’animation'}`}
      style={[styles.frame, { backgroundColor: colors.card }]}
    >
      <Image source={media.start} style={styles.image} resizeMode="contain" />
      <Animated.Image source={media.end} style={[styles.image, { opacity: progress }]} resizeMode="contain" />
      <View style={[styles.badge, { backgroundColor: colors.overlay }]}>
        <Ionicons name={isPlaying ? 'pause' : 'play'} size={14} color="#FFFFFF" />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', aspectRatio: 3 / 2, borderRadius: radius.lg, overflow: 'hidden' },
  empty: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  image: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  badge: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

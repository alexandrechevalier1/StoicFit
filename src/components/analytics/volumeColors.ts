import type { VolumeStatus } from '../../domain/volumeTargets';
import type { ThemeColors } from '../../theme/colors';

export const volumeColor = (colors: ThemeColors, status: VolumeStatus | undefined) => {
  switch (status) {
    case 'low':
      return colors.volumeLow;
    case 'onTarget':
      return colors.volumeOnTarget;
    case 'high':
      return colors.volumeHigh;
    default:
      return colors.border;
  }
};

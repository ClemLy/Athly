import { Dimensions, Platform, useWindowDimensions } from 'react-native';

// Taille d'une couche plein écran posée dans une Modal transparente.
// Android natif : la fenêtre n'inclut pas la barre de navigation, on prend la
// hauteur de l'écran pour passer dessous.
// Web : « screen » est l'écran physique, plus grand que la zone visible. S'en
// servir pousse le bas de la couche, donc ses boutons, hors de l'écran (#219).
export function useFullScreenBox() {
  const { width, height } = useWindowDimensions();
  if (Platform.OS === 'web') return { width, height };
  return { width, height: Math.max(height, Dimensions.get('screen').height) };
}

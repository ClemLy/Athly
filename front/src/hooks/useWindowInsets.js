import { createContext, useContext } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Marges de la fenêtre entière, pour une Modal plein écran. Quand le bandeau de
// connexion est affiché, il occupe déjà la barre d'état : les écrans placés
// dessous reçoivent une marge haute nulle, mais une Modal couvre toute la
// fenêtre et a encore besoin de la vraie valeur.
export const WindowInsetsContext = createContext(null);

export function useWindowInsets() {
  const insets = useSafeAreaInsets();
  return useContext(WindowInsetsContext) ?? insets;
}

import { ReactNode, useEffect, useRef } from 'react';
import { Animated } from 'react-native';

/** Fondu d'entrée léger à chaque affichage d'écran (~250 ms, driver natif). */
export function FadeIn({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: 1,
      duration: 260,
      delay,
      useNativeDriver: true,
    }).start();
  }, [opacity, delay]);

  return <Animated.View style={{ flex: 1, opacity }}>{children}</Animated.View>;
}

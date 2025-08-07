import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  SafeAreaView,
  Dimensions,
  TouchableOpacity,
  Animated,
  Vibration,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { KeyboardAwareWrapper } from '../components/KeyboardAwareWrapper';
import { theme } from '../utils/theme';
import Reanimated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withTiming,
  withRepeat,
  withDelay,
  interpolate,
  runOnJS,
  Extrapolation,
  Easing,
} from 'react-native-reanimated';
import { User } from '../types';

const { width, height } = Dimensions.get('window');

export interface LoginScreenProps {
  onLogin: (user: User) => void;
}

const AnimatedTextInput = Reanimated.createAnimatedComponent(TextInput);
const AnimatedTouchableOpacity = Reanimated.createAnimatedComponent(TouchableOpacity);

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  // Animation values
  const cardY = useSharedValue(height);
  const scanLineX = useSharedValue(-width);
  const focusGlow = useSharedValue(0);
  const buttonScale = useSharedValue(1);
  const checkmarkOpacity = useSharedValue(0);
  const textRevealProgress = useSharedValue(0);
  const smokeOpacity = useSharedValue(0.3);
  const particleY1 = useSharedValue(height);
  const particleY2 = useSharedValue(height);
  const particleY3 = useSharedValue(height);
  const buttonGlow = useSharedValue(0);

  // Animated Ref
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Entry animation
    cardY.value = withDelay(500, withSpring(0, {
      damping: 15,
      stiffness: 150,
    }));

    // Scanning lines animation
    const scanAnimation = () => {
      scanLineX.value = withTiming(width + 100, {
        duration: 3000,
        easing: Easing.linear,
      }, () => {
        scanLineX.value = -width;
        runOnJS(scanAnimation)();
      });
    };
    scanAnimation();

    // Smoke animation
    const smokeAnimation = () => {
      smokeOpacity.value = withTiming(0.6, {
        duration: 4000,
        easing: Easing.inOut(Easing.ease),
      }, () => {
        smokeOpacity.value = withTiming(0.3, {
          duration: 4000,
          easing: Easing.inOut(Easing.ease),
        }, () => {
          runOnJS(smokeAnimation)();
        });
      });
    };
    smokeAnimation();

    // Floating particles animation
    const floatingParticles = () => {
      particleY1.value = withTiming(-100, {
        duration: 8000,
        easing: Easing.linear,
      }, () => {
        particleY1.value = height + 100;
        runOnJS(floatingParticles)();
      });
      
      particleY2.value = withDelay(2000, withTiming(-100, {
        duration: 6000,
        easing: Easing.linear,
      }, () => {
        particleY2.value = height + 100;
      }));
      
      particleY3.value = withDelay(4000, withTiming(-100, {
        duration: 10000,
        easing: Easing.linear,
      }, () => {
        particleY3.value = height + 100;
      }));
    };
    floatingParticles();

    // Cursor pulse animation
    const pulse = () => {
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.3,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ]).start(() => pulse());
    };
    pulse();
  }, []);

  useEffect(() => {
    // Focus glow animation
    focusGlow.value = withTiming(isFocused ? 1 : 0, {
      duration: 300,
      easing: Easing.inOut(Easing.ease),
    });
  }, [isFocused]);

  useEffect(() => {
    // Button glow animation when loading
    buttonGlow.value = withTiming(loading ? 1 : 0, {
      duration: 500,
      easing: Easing.inOut(Easing.ease),
    });
  }, [loading]);

  const handleNameChange = (value: string) => {
    setName(value);
    // Character reveal animation
    textRevealProgress.value = withTiming(value.length, {
      duration: 100,
      easing: Easing.out(Easing.ease),
    });
    
    // Subtle haptic feedback for each character
    if (value.length > name.length) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const handleLogin = async () => {
    if (!name.trim() || name.trim().length < 2) {
      // Shake animation for error with haptic feedback
      buttonScale.value = withRepeat(
        withTiming(1.05, { duration: 100 }),
        3,
        true
      );
      // Strong error haptic
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setLoading(true);
    
    // Success haptic feedback
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    // Button press animation
    buttonScale.value = withSpring(0.95, {}, () => {
      buttonScale.value = withSpring(1.05);
    });

    try {
      // Simulate loading
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      // Success animation with haptic
      checkmarkOpacity.value = withTiming(1, { duration: 300 }, () => {
        checkmarkOpacity.value = withTiming(0, { duration: 300 });
      });
      
      // Success haptic
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      const user: User = {
        id: Date.now().toString(),
        name: name.trim(),
        createdAt: new Date(),
      };
      
      setTimeout(() => onLogin(user), 800);
    } catch (error) {
      setLoading(false);
      buttonScale.value = withSpring(1);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  // Animated styles
  const cardAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: cardY.value }],
  }));

  const scanLineStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: scanLineX.value }],
  }));

  const glowStyle = useAnimatedStyle(() => {
    const borderColorValue = interpolate(
      focusGlow.value,
      [0, 1],
      [0, 1],
      Extrapolation.CLAMP
    );
    const shadowOpacityValue = interpolate(
      focusGlow.value,
      [0, 1],
      [0.3, 0.8],
      Extrapolation.CLAMP
    );
    
    return {
      borderColor: borderColorValue > 0.5 ? theme.colors.success : theme.colors.primary,
      shadowColor: borderColorValue > 0.5 ? theme.colors.success : theme.colors.primary,
      shadowOpacity: shadowOpacityValue,
    };
  });

  const buttonAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonScale.value }],
  }));

  const checkmarkStyle = useAnimatedStyle(() => ({
    opacity: checkmarkOpacity.value,
  }));

  const smokeStyle = useAnimatedStyle(() => ({
    opacity: smokeOpacity.value,
  }));

  const particleStyle1 = useAnimatedStyle(() => ({
    transform: [{ translateY: particleY1.value }, { translateX: 20 }],
  }));

  const particleStyle2 = useAnimatedStyle(() => ({
    transform: [{ translateY: particleY2.value }, { translateX: width - 40 }],
  }));

  const particleStyle3 = useAnimatedStyle(() => ({
    transform: [{ translateY: particleY3.value }, { translateX: width * 0.6 }],
  }));

  const buttonGlowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(buttonGlow.value, [0, 1], [0, 0.8], Extrapolation.CLAMP),
  }));

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      
      <KeyboardAwareWrapper offset={40} animationType="spring">
        {/* Dynamic Gradient Background */}
        <LinearGradient
          colors={['#0B1426', '#2D1B69', '#8B5CF6', '#06B6D4']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradientBackground}
        />

      {/* Animated Smoke/Mist Texture */}
      <Reanimated.View style={[styles.smokeLayer, smokeStyle]}>
        <LinearGradient
          colors={['rgba(139, 92, 246, 0.1)', 'rgba(6, 182, 212, 0.1)', 'transparent']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Reanimated.View>

      {/* Scanner Lines */}
      <Reanimated.View style={[styles.scanLine, scanLineStyle]} />
      <Reanimated.View style={[styles.scanLine2, scanLineStyle]} />

      {/* Floating Particles */}
      <Reanimated.View style={[styles.particle, particleStyle1]} />
      <Reanimated.View style={[styles.particle, particleStyle2]} />
      <Reanimated.View style={[styles.particle, particleStyle3]} />

      {/* Main Card */}
      <Reanimated.View style={[styles.cardContainer, cardAnimatedStyle]}>
        <BlurView intensity={20} style={styles.card}>
          <Reanimated.View style={[styles.cardGlow, glowStyle]} />
          
          {/* Progress Indicator */}
          <View style={styles.progressContainer}>
            <Text style={styles.progressText}>Step 1 of 3</Text>
            <View style={styles.progressBar}>
              <View style={styles.progressFill} />
            </View>
          </View>

          {/* Avatar Placeholder */}
          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              <Text style={styles.avatarIcon}>👤</Text>
            </View>
          </View>

          {/* App Branding */}
          <View style={styles.brandingContainer}>
            <Text style={styles.appName}>nozone</Text>
            <Text style={styles.tagline}>Message anyone, anywhere — even offline</Text>
          </View>

          {/* Title */}
          <Text style={styles.title}>What should we call you?</Text>

          {/* Input Field */}
          <View style={styles.inputContainer}>
            <AnimatedTextInput
              style={[styles.input, glowStyle]}
              value={name}
              onChangeText={handleNameChange}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              placeholder="Your nickname in the no-zone..."
              placeholderTextColor="rgba(255, 255, 255, 0.5)"
              autoCapitalize="words"
              autoFocus
              maxLength={30}
            />
            {name.length === 0 && (
              <Animated.View style={[styles.cursor, { transform: [{ scale: pulseAnim }] }]} />
            )}
          </View>

          {/* Continue Button */}
          <AnimatedTouchableOpacity
            style={[styles.button, buttonAnimatedStyle]}
            onPress={handleLogin}
            disabled={loading}
          >
            <Reanimated.View style={[styles.buttonGlowRing, buttonGlowStyle]} />
            <LinearGradient
              colors={['#4A90E2', '#8B5CF6', '#EC4899']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.buttonGradient}
            >
              <Text style={styles.buttonText}>
                {loading ? "Getting ready..." : "Lock it in 🔒"}
              </Text>
              
              {/* Success Checkmark */}
              <Reanimated.View style={[styles.checkmark, checkmarkStyle]}>
                <Text style={styles.checkmarkText}>✓</Text>
              </Reanimated.View>
            </LinearGradient>
          </AnimatedTouchableOpacity>
        </BlurView>
      </Reanimated.View>
      </KeyboardAwareWrapper>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },

  gradientBackground: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: height * 1.2,
  },

  smokeLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: height * 1.2,
    opacity: 0.3,
  },

  scanLine: {
    position: 'absolute',
    width: 2,
    height: height,
    backgroundColor: 'rgba(139, 92, 246, 0.8)',
    shadowColor: theme.colors.secondary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
    transform: [{ rotate: '15deg' }],
  },

  scanLine2: {
    position: 'absolute',
    width: 1,
    height: height,
    backgroundColor: 'rgba(6, 182, 212, 0.6)',
    shadowColor: theme.colors.info,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 8,
    transform: [{ rotate: '15deg' }],
    left: 20,
  },

  cardContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },

  card: {
    width: width * 0.9,
    maxWidth: 400,
    borderRadius: 24,
    padding: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    shadowColor: theme.colors.secondary,
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.3,
    shadowRadius: 30,
    elevation: 10,
    overflow: 'hidden',
  },

  cardGlow: {
    position: 'absolute',
    top: -2,
    left: -2,
    right: -2,
    bottom: -2,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: '#4A90E2',
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 20,
    shadowOpacity: 0.5,
  },

  progressContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },

  progressText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 8,
    letterSpacing: 1,
  },

  progressBar: {
    width: 60,
    height: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 1,
    overflow: 'hidden',
  },

  progressFill: {
    width: '33%',
    height: '100%',
    backgroundColor: '#8B5CF6',
    borderRadius: 1,
  },

  avatarContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },

  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },

  avatarIcon: {
    fontSize: 24,
    opacity: 0.7,
  },

  title: {
    fontSize: 24,
    fontWeight: '600',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 32,
    letterSpacing: -0.5,
    fontFamily: 'System', // Would be Satoshi/Inter in production
  },

  inputContainer: {
    position: 'relative',
    marginBottom: 32,
  },

  input: {
    height: 56,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 16,
    paddingHorizontal: 20,
    fontSize: 18,
    color: '#FFFFFF',
    borderWidth: 2,
    borderColor: 'rgba(74, 144, 226, 0.3)',
    fontWeight: '500',
    letterSpacing: 0.5,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 10,
    shadowOpacity: 0.5,
  },

  cursor: {
    position: 'absolute',
    right: 20,
    top: 18,
    width: 2,
    height: 20,
    backgroundColor: '#8B5CF6',
    borderRadius: 1,
  },

  button: {
    height: 56,
    borderRadius: 28,
    overflow: 'hidden',
    shadowColor: theme.colors.secondary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 10,
  },

  buttonGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },

  buttonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: 0.5,
  },

  checkmark: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: theme.colors.success,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: theme.colors.success,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
  },

  checkmarkText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },

  brandingContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },

  appName: {
    fontSize: 36,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 2,
    marginBottom: 8,
  },

  tagline: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    letterSpacing: 0.5,
    fontStyle: 'italic',
    fontWeight: '300',
  },

  particle: {
    position: 'absolute',
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(139, 92, 246, 0.6)',
    shadowColor: theme.colors.secondary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 6,
  },

  buttonGlowRing: {
    position: 'absolute',
    top: -4,
    left: -4,
    right: -4,
    bottom: -4,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: theme.colors.secondary,
    shadowColor: theme.colors.secondary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 20,
  },
});

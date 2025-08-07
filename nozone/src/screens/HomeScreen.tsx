import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withDelay,
  FadeIn,
  SlideInUp,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Feather } from '@expo/vector-icons';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useLocalMessages } from '../hooks/useLocalMessages';
import { useSyncEngine } from '../hooks/useSyncEngine';
import { NetworkStatusBar } from '../components/NetworkStatusBar';
import { showError, showSuccess } from '../services/errorService';
import { theme } from '../utils/theme';
import { User } from '../types';

const { width } = Dimensions.get('window');

interface HomeScreenProps {
  user: User;
  onCompose: () => void;
  onQueue: () => void;
  onSettings: () => void;
  onProfile: () => void;
  onDirectInbox?: () => void;
  onDirectCompose?: (username?: string) => void;
  onUIShowcase?: () => void;
  onResponsiveDemo?: () => void;
  onEnhancementsDemo?: () => void;
}

const StatCard: React.FC<{
  title: string;
  value: number;
  icon: string;
  color: string;
  delay: number;
}> = ({ title, value, icon, color, delay }) => {
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    scale.value = withDelay(delay, withSpring(1, { damping: 12 }));
    opacity.value = withDelay(delay, withTiming(1, { duration: 600 }));
  }, [delay, scale, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[styles.statCard, animatedStyle]}>
      <View style={[styles.iconContainer, { backgroundColor: color + '20' }]}>
        <Feather name={icon as any} size={24} color={color} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statTitle}>{title}</Text>
    </Animated.View>
  );
};

export const HomeScreen: React.FC<HomeScreenProps> = ({
  user,
  onCompose,
  onQueue,
  onSettings,
  onProfile,
  onDirectInbox,
  onDirectCompose,
  onUIShowcase,
  onResponsiveDemo,
  onEnhancementsDemo,
}) => {
  const { isOnline } = useOnlineStatus();
  const { stats, loading } = useLocalMessages(user.id);
  const { isSyncing, actions } = useSyncEngine(user.id);

  const syncButtonScale = useSharedValue(1);

  const handleSyncPress = async () => {
    // Haptic feedback
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    syncButtonScale.value = withSpring(0.95, { duration: 100 }, () => {
      syncButtonScale.value = withSpring(1);
    });

    if (isOnline) {
      try {
        await actions.syncMessages();
        // Success haptic
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        showSuccess('Messages synced successfully');
      } catch (error) {
        showError(error, 'Sync failed');
        // Error haptic
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    } else {
      // Warning haptic for offline
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
  };

  const syncButtonAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: syncButtonScale.value }],
  }));

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <NetworkStatusBar />
      
      {/* Header */}
      <Animated.View entering={FadeIn.delay(200)} style={styles.header}>
        <View>
          <Text style={styles.welcomeText}>Hey {user.name}!</Text>
          <Text style={styles.subtitleText}>Ready to send messages anywhere?</Text>
        </View>
        <TouchableOpacity style={styles.profileButton} onPress={onProfile}>
          <Feather name="user" size={24} color={theme.colors.onBackground} />
        </TouchableOpacity>
      </Animated.View>

      {/* Stats Cards */}
      <Animated.View entering={SlideInUp.delay(400)} style={styles.statsContainer}>
        <StatCard
          title="Total Sent"
          value={stats.sent}
          icon="check-circle"
          color={theme.colors.success}
          delay={100}
        />
        <StatCard
          title="Pending"
          value={stats.pending}
          icon="clock"
          color={theme.colors.warning}
          delay={200}
        />
        <StatCard
          title="Failed"
          value={stats.failed}
          icon="x-circle"
          color={theme.colors.error}  
          delay={300}
        />
      </Animated.View>

      {/* Sync Button */}
      <Animated.View entering={SlideInUp.delay(600)} style={styles.syncSection}>
        <Animated.View style={syncButtonAnimatedStyle}>
          <TouchableOpacity
            style={[
              styles.syncButton,
              {
                backgroundColor: isOnline ? theme.colors.primary : theme.colors.surfaceVariant,
                opacity: isSyncing ? 0.7 : 1,
              },
            ]}
            onPress={handleSyncPress}
            disabled={isSyncing}
          >
            <Feather
              name={isOnline ? (isSyncing ? "rotate-cw" : "wifi") : "wifi-off"}
              size={20}
              color={isOnline ? theme.colors.onPrimary : theme.colors.textSecondary}
            />
            <Text
              style={[
                styles.syncButtonText,
                { color: isOnline ? theme.colors.onPrimary : theme.colors.textSecondary },
              ]}
            >
              {isSyncing ? "Syncing..." : isOnline ? "Sync Now" : "Offline Mode"}
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>

      {/* Action Buttons */}
      <Animated.View entering={SlideInUp.delay(800)} style={styles.actionsContainer}>
        <TouchableOpacity 
          style={styles.primaryAction} 
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            onDirectCompose?.();
          }}
        >
          <Feather name="message-circle" size={24} color={theme.colors.onPrimary} />
          <Text style={styles.primaryActionText}>Direct Message</Text>
        </TouchableOpacity>

        <View style={styles.secondaryActions}>
          <TouchableOpacity 
            style={styles.secondaryAction} 
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onDirectInbox?.();
            }}
          >
            <Feather name="inbox" size={20} color={theme.colors.primary} />
            <Text style={styles.secondaryActionText}>Conversations</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.secondaryAction} 
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onCompose();
            }}
          >
            <Feather name="edit" size={20} color={theme.colors.primary} />
            <Text style={styles.secondaryActionText}>Schedule</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.secondaryAction} 
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onQueue();
            }}
          >
            <Feather name="list" size={20} color={theme.colors.primary} />
            <Text style={styles.secondaryActionText}>Queue</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.secondaryAction} 
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onUIShowcase?.();
            }}
          >
            <Feather name="layers" size={20} color={theme.colors.primary} />
            <Text style={styles.secondaryActionText}>UI Showcase</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.secondaryAction} 
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onResponsiveDemo?.();
            }}
          >
            <Feather name="smartphone" size={20} color={theme.colors.primary} />
            <Text style={styles.secondaryActionText}>Responsive</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.secondaryAction} 
            onPress={() => {
              onEnhancementsDemo?.();
            }}
          >
            <Feather name="zap" size={20} color={theme.colors.textSecondary} />
            <Text style={styles.secondaryActionText}>See Enhancements</Text>
          </TouchableOpacity>          <TouchableOpacity 
            style={styles.secondaryAction} 
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onSettings();
            }}
          >
            <Feather name="settings" size={20} color={theme.colors.primary} />
            <Text style={styles.secondaryActionText}>Settings</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSizes.md,
    fontFamily: theme.fonts.medium,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.lg,
  },
  welcomeText: {
    fontSize: theme.fontSizes.xxl,
    fontFamily: theme.fonts.bold,
    color: theme.colors.onBackground,
    marginBottom: theme.spacing.xs,
  },
  subtitleText: {
    fontSize: theme.fontSizes.md,
    fontFamily: theme.fonts.regular,
    color: theme.colors.textSecondary,
  },
  profileButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.xl,
  },
  statCard: {
    width: (width - theme.spacing.md * 2 - theme.spacing.md * 2) / 3,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    alignItems: 'center',
    ...theme.shadows.sm,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  statValue: {
    fontSize: theme.fontSizes.xxl,
    fontFamily: theme.fonts.bold,
    color: theme.colors.onSurface,
    marginBottom: theme.spacing.xs,
  },
  statTitle: {
    fontSize: theme.fontSizes.sm,
    fontFamily: theme.fonts.medium,
    color: theme.colors.textSecondary,
    textAlign: 'center',
  },
  syncSection: {
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.xl,
  },
  syncButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.md,
    borderRadius: theme.borderRadius.lg,
    ...theme.shadows.sm,
  },
  syncButtonText: {
    fontSize: theme.fontSizes.md,
    fontFamily: theme.fonts.medium,
    marginLeft: theme.spacing.sm,
  },
  actionsContainer: {
    paddingHorizontal: theme.spacing.md,
    flex: 1,
    justifyContent: 'flex-end',
    paddingBottom: theme.spacing.xl,
  },
  primaryAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing.lg,
    borderRadius: theme.borderRadius.lg,
    marginBottom: theme.spacing.md,
    ...theme.shadows.md,
  },
  primaryActionText: {
    fontSize: theme.fontSizes.lg,
    fontFamily: theme.fonts.medium,
    color: theme.colors.onPrimary,
    marginLeft: theme.spacing.sm,
  },
  secondaryActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  secondaryAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surface,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  secondaryActionText: {
    fontSize: theme.fontSizes.md,
    fontFamily: theme.fonts.medium,
    color: theme.colors.primary,
    marginLeft: theme.spacing.xs,
  },
});

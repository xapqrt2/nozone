import React, { useState, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { LoginScreen } from './src/screens/LoginScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { QueueScreen } from './src/screens/QueueScreen';
import { ComposeScreen } from './src/screens/ComposeScreen';
import { SettingsScreen } from './src/screens/SettingsScreenEnhanced';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { DirectInboxScreen } from './src/screens/DirectInboxScreen';
import { DirectComposeScreen } from './src/screens/DirectComposeScreen';
import { DirectChatScreen } from './src/screens/DirectChatScreen';
import { UIShowcaseScreen } from './src/screens/UIShowcaseScreen';
import { ResponsiveDemo } from './src/screens/ResponsiveDemo';
import { EnhancementsDemo } from './src/screens/EnhancementsDemo';
import { Loading } from './src/components/Loading';
import { NetworkService } from './src/services/network';
import { NotificationService } from './src/services/notifications';
import { SupabaseService } from './src/services/supabase';
import { StorageService } from './src/services/storage';
import { PerformanceService } from './src/services/performanceService';
import { OfflineQueueService } from './src/services/offlineQueueService';
import { testSupabaseConnection, testDatabaseTables } from './src/utils/supabaseTest';
import { User, Message } from './src/types';
import { theme } from './src/utils/theme';

type Screen = 'login' | 'home' | 'queue' | 'compose' | 'settings' | 'profile' | 'directInbox' | 'directCompose' | 'directChat' | 'uiShowcase' | 'responsiveDemo' | 'enhancementsDemo';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('login');
  const [user, setUser] = useState<User | null>(null);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Direct messaging state
  const [conversationId, setConversationId] = useState<string>('');
  const [otherUser, setOtherUser] = useState<{ id: string; username: string; name: string } | null>(null);
  const [prefilledUsername, setPrefilledUsername] = useState<string>('');

  useEffect(() => {
    PerformanceService.trackAppStartup();
    initializeApp();
  }, []);

  const initializeApp = async () => {
    try {
      console.log('🔍 Testing Supabase connection...');
      const supabaseConnected = await SupabaseService.testConnection();
      
      if (!supabaseConnected) {
        console.warn('⚠️ Supabase not connected - running in offline mode');
      }

      // Initialize services
      await NetworkService.getCurrentStatus();
      NetworkService.startListening();
      await NotificationService.requestPermissions();
      await OfflineQueueService.initialize();

      // Check if user is already logged in
      const existingUser = await StorageService.getUser();
      if (existingUser) {
        setUser(existingUser);
        setCurrentScreen('home');
      }

      PerformanceService.markAppReady();
    } catch (error) {
      console.error('App initialization error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = (loggedInUser: User) => {
    setUser(loggedInUser);
    setCurrentScreen('home');
  };

  const handleLogout = () => {
    setUser(null);
    setCurrentScreen('login');
  };

  const handleCompose = () => {
    setEditingMessage(null);
    setCurrentScreen('compose');
  };

  const handleQueue = () => {
    setCurrentScreen('queue');
  };

  const handleEditMessage = (message: Message) => {
    setEditingMessage(message);
    setCurrentScreen('compose');
  };

  const handleBackToHome = () => {
    setEditingMessage(null);
    setCurrentScreen('home');
  };

  const handleSettings = () => {
    setCurrentScreen('settings');
  };

  const handleProfile = () => {
    setCurrentScreen('profile');
  };

  // Direct messaging handlers
  const handleDirectInbox = () => {
    setCurrentScreen('directInbox');
  };

  const handleDirectCompose = (username?: string) => {
    setPrefilledUsername(username || '');
    setCurrentScreen('directCompose');
  };

  const handleDirectChat = (convId: string, otherUserData: { id: string; username: string; name: string }) => {
    setConversationId(convId);
    setOtherUser(otherUserData);
    setCurrentScreen('directChat');
  };

  const handleUIShowcase = () => {
    setCurrentScreen('uiShowcase');
  };

  const handleResponsiveDemo = () => {
    setCurrentScreen('responsiveDemo');
  };
  
  const handleEnhancementsDemo = () => {
    setCurrentScreen('enhancementsDemo');
  };

  if (loading) {
    return <Loading fullScreen text="Initializing Nozone..." />;
  }

  const renderCurrentScreen = () => {
    switch (currentScreen) {
      case 'login':
        return <LoginScreen onLogin={handleLogin} />;
      
      case 'home':
        if (!user) return <LoginScreen onLogin={handleLogin} />;
        return (
          <HomeScreen
            user={user}
            onCompose={handleCompose}
            onQueue={handleQueue}
            onSettings={handleSettings}
            onProfile={handleProfile}
            onDirectInbox={handleDirectInbox}
            onDirectCompose={handleDirectCompose}
            onUIShowcase={handleUIShowcase}
            onResponsiveDemo={handleResponsiveDemo}
            onEnhancementsDemo={handleEnhancementsDemo}
          />
        );

      case 'queue':
        if (!user) return <LoginScreen onLogin={handleLogin} />;
        return (
          <QueueScreen
            user={user}
            onBack={handleBackToHome}
            onEditMessage={handleEditMessage}
          />
        );
      
      case 'compose':
        if (!user) return <LoginScreen onLogin={handleLogin} />;
        return (
          <ComposeScreen
            user={user}
            editMessage={editingMessage || undefined}
            onBack={handleBackToHome}
            onSave={handleBackToHome}
          />
        );

      case 'profile':
        if (!user) return <LoginScreen onLogin={handleLogin} />;
        return (
          <ProfileScreen
            user={user}
            onBack={handleBackToHome}
            onLogout={handleLogout}
          />
        );
      
      case 'settings':
        if (!user) return <LoginScreen onLogin={handleLogin} />;
        return (
          <SettingsScreen
            user={user}
            onBack={handleBackToHome}
            onLogout={handleLogout}
          />
        );
      
      case 'directInbox':
        if (!user) return <LoginScreen onLogin={handleLogin} />;
        return (
          <DirectInboxScreen
            user={user}
            onBack={handleBackToHome}
            onOpenChat={handleDirectChat}
            onStartNewChat={handleDirectCompose}
          />
        );
      
      case 'directCompose':
        if (!user) return <LoginScreen onLogin={handleLogin} />;
        return (
          <DirectComposeScreen
            user={user}
            onBack={() => setCurrentScreen('directInbox')}
            onChatCreated={handleDirectChat}
            prefilledUsername={prefilledUsername}
          />
        );
      
      case 'uiShowcase':
        return <UIShowcaseScreen />;

      case 'responsiveDemo':
        return <ResponsiveDemo />;
        
      case 'enhancementsDemo':
        return <EnhancementsDemo onBack={() => setCurrentScreen('home')} />;
      
      case 'directChat':
        if (!user || !otherUser) return <LoginScreen onLogin={handleLogin} />;
        return (
          <DirectChatScreen
            user={user}
            conversationId={conversationId}
            otherUser={otherUser}
            onBack={() => setCurrentScreen('directInbox')}
          />
        );
      
      default:
        return <LoginScreen onLogin={handleLogin} />;
    }
  };

  return (
    <SafeAreaProvider>
      <View style={styles.container}>
        <StatusBar style="light" backgroundColor={theme.colors.background} />
        {renderCurrentScreen()}
        <Toast />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
});

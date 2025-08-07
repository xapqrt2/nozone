import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Animated,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { SupabaseService } from '../services/supabase';
import { showError, showSuccess } from '../services/errorService';
import { ValidationService } from '../services/validationService';
import { useLoadingStates } from '../services/loadingService';
import { theme, typography } from '../utils/theme';
import { useResponsive } from '../utils/responsive';
import { accessibleProps, accessibilityLabels, focusManagement } from '../utils/accessibility';
import { calmAnimations, feedbackAnimations } from '../utils/motion';
import { User } from '../types';

interface DirectComposeScreenProps {
  user: User;
  onBack: () => void;
  onChatCreated: (conversationId: string, otherUser: { id: string; username: string; name: string }) => void;
  prefilledUsername?: string;
}

export const DirectComposeScreen: React.FC<DirectComposeScreenProps> = ({
  user,
  onBack,
  onChatCreated,
  prefilledUsername = '',
}) => {
  const [username, setUsername] = useState(prefilledUsername);
  const [message, setMessage] = useState('');
  const [userFound, setUserFound] = useState<User | null>(null);
  const [searchError, setSearchError] = useState('');
  const [usernameError, setUsernameError] = useState('');
  const [messageError, setMessageError] = useState('');

  const { setLoading, isLoading } = useLoadingStates(['search', 'send']);
  const { device, spacing, fontSize, touchTarget, isSmall } = useResponsive();
  
  // Animation refs
  const screenOpacity = useRef(new Animated.Value(0)).current;
  const formTranslateY = useRef(new Animated.Value(30)).current;
  const sendButtonScale = useRef(new Animated.Value(1)).current;
  const errorShake = useRef(new Animated.Value(0)).current;
  
  // Input refs for focus management
  const usernameInputRef = useRef<TextInput>(null);
  const messageInputRef = useRef<TextInput>(null);
  const headerRef = useRef<View>(null);

  useEffect(() => {
    // Animate screen entrance
    animateScreenIn();
    
    // Set focus to header for screen readers
    setTimeout(() => {
      focusManagement.setFocus(headerRef);
    }, 300);
    
    // Auto-focus username input after animations
    setTimeout(() => {
      usernameInputRef.current?.focus();
    }, 600);
  }, []);

  const animateScreenIn = async () => {
    screenOpacity.setValue(0);
    formTranslateY.setValue(30);
    
    await Promise.all([
      calmAnimations.fadeIn(screenOpacity, 400),
      calmAnimations.slideUp(formTranslateY, 30, 500),
    ]);
  };

  const searchUser = async (searchUsername: string) => {
    if (!searchUsername.trim()) {
      setUserFound(null);
      setSearchError('');
      setUsernameError('');
      return;
    }

    // Validate username format first
    const validation = ValidationService.validateUsername(searchUsername);
    if (!validation.isValid) {
      setUsernameError(validation.error || '');
      setUserFound(null);
      setSearchError('');
      return;
    }

    setUsernameError('');
    setLoading('search', true);

    try {
      const foundUser = await SupabaseService.searchUserByUsername(searchUsername.trim());
      
      if (foundUser) {
        setUserFound(foundUser);
        setSearchError('');
        focusManagement.announce(`User found: ${foundUser.name || foundUser.username}`);
      } else {
        setUserFound(null);
        setSearchError('User not found');
        feedbackAnimations.errorShake(errorShake).start();
        focusManagement.announce('User not found');
      }
    } catch (error) {
      showError(error, 'Search failed');
      setSearchError('Search failed');
      feedbackAnimations.errorShake(errorShake).start();
      focusManagement.announce('Search failed');
    } finally {
      setLoading('search', false);
    }
  };

  const handleUsernameChange = (text: string) => {
    setUsername(text);
    setSearchError('');
    setUsernameError('');
    
    // Debounced search after user stops typing
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      searchUser(text);
    }, 500);
  };

  const handleMessageChange = (text: string) => {
    setMessage(text);
    setMessageError('');
  };
  
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleSendMessage = async () => {
    // Validate inputs
    const usernameValidation = ValidationService.validateUsername(username);
    const messageValidation = ValidationService.validateMessage(message);

    if (!usernameValidation.isValid) {
      setUsernameError(usernameValidation.error || '');
      showError(new Error('Invalid username'), 'Validation error');
      feedbackAnimations.errorShake(errorShake).start();
      return;
    }

    if (!messageValidation.isValid) {
      setMessageError(messageValidation.error || '');
      showError(new Error('Invalid message'), 'Validation error');
      feedbackAnimations.errorShake(errorShake).start();
      return;
    }

    if (!userFound) {
      setSearchError('Please find a valid user first');
      showError(new Error('No user selected'), 'User selection required');
      feedbackAnimations.errorShake(errorShake).start();
      return;
    }

    setLoading('send', true);
    
    // Button press animation
    feedbackAnimations.buttonPress(sendButtonScale).start();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const conversation = await SupabaseService.createDirectConversation(
        user.id,
        userFound.id,
        message.trim()
      );

      focusManagement.announce('Message sent successfully');
      showSuccess('Message sent successfully');
      
      onChatCreated(conversation.id, {
        id: userFound.id,
        username: userFound.username || '',
        name: userFound.name || userFound.username || '',
      });
    } catch (error) {
      showError(error, 'Failed to send message');
      feedbackAnimations.errorShake(errorShake).start();
      focusManagement.announce('Failed to send message');
    } finally {
      setLoading('send', false);
    }
  };

  const handleKeyboardSubmit = () => {
    if (username.trim() && !userFound) {
      // Search if user hasn't been found yet
      searchUser(username.trim());
    } else if (userFound && message.trim()) {
      // Send message if everything is ready
      handleSendMessage();
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Animated.View 
        style={[
          styles.content,
          { 
            opacity: screenOpacity,
            transform: [{ translateY: formTranslateY }],
            paddingHorizontal: spacing.md,
          }
        ]}
      >
        {/* Header */}
        <View 
          ref={headerRef}
          style={[
            styles.header,
            { marginBottom: spacing.lg }
          ]}
          {...accessibleProps.header('New Message')}
        >
          <TouchableOpacity
            style={[
              styles.backButton,
              {
                minWidth: touchTarget.minSize,
                minHeight: touchTarget.minSize,
              }
            ]}
            onPress={onBack}
            {...accessibleProps.button(accessibilityLabels.backButton)}
          >
            <Feather name="arrow-left" size={24} color={theme.colors.onBackground} />
          </TouchableOpacity>
          
          <Text 
            style={[
              styles.headerTitle,
              { fontSize: fontSize.xl, lineHeight: fontSize.xl * 1.2 }
            ]}
          >
            New Message
          </Text>
          
          <View style={{ width: touchTarget.minSize }} />
        </View>

        <ScrollView 
          style={styles.form}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Username Input */}
          <View style={[styles.inputGroup, { marginBottom: spacing.md }]}>
            <Text 
              style={[
                styles.inputLabel,
                { fontSize: fontSize.md, marginBottom: spacing.xs }
              ]}
            >
              To:
            </Text>
            <Animated.View 
              style={[
                styles.inputContainer,
                { 
                  transform: [{ translateX: errorShake }],
                  minHeight: touchTarget.minHeight,
                }
              ]}
            >
              <TextInput
                ref={usernameInputRef}
                style={[
                  styles.textInput,
                  { fontSize: fontSize.md, lineHeight: fontSize.md * 1.4 }
                ]}
                value={username}
                onChangeText={handleUsernameChange}
                placeholder="Enter username"
                placeholderTextColor={theme.colors.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                onSubmitEditing={handleKeyboardSubmit}
                {...accessibleProps.textInput(
                  'Recipient username',
                  'Enter the username of the person you want to message'
                )}
              />
              {username.trim() && (
                <View style={styles.searchIndicator}>
                  {userFound ? (
                    <Feather name="check-circle" size={20} color={theme.colors.success} />
                  ) : searchError ? (
                    <Feather name="x-circle" size={20} color={theme.colors.error} />
                  ) : (
                    <Feather name="search" size={20} color={theme.colors.textSecondary} />
                  )}
                </View>
              )}
            </Animated.View>
            
            {/* User found indicator */}
            {userFound && (
              <View 
                style={[
                  styles.userFoundContainer,
                  { marginTop: spacing.sm, padding: spacing.sm }
                ]}
              >
                <Feather name="user" size={16} color={theme.colors.success} />
                <Text 
                  style={[
                    styles.userFoundText,
                    { fontSize: fontSize.sm, marginLeft: spacing.xs }
                  ]}
                >
                  {userFound.name || userFound.username}
                </Text>
              </View>
            )}
            
            {/* Search error */}
            {searchError && (
              <Text 
                style={[
                  styles.errorText,
                  { fontSize: fontSize.sm, marginTop: spacing.xs }
                ]}
              >
                {searchError}
              </Text>
            )}
          </View>

          {/* Message Input */}
          <View style={styles.inputGroup}>
            <Text 
              style={[
                styles.inputLabel,
                { fontSize: fontSize.md, marginBottom: spacing.xs }
              ]}
            >
              Message:
            </Text>
            <View 
              style={[
                styles.messageInputContainer,
                { minHeight: isSmall ? 100 : 120 }
              ]}
            >
              <TextInput
                ref={messageInputRef}
                style={[
                  styles.messageInput,
                  { fontSize: fontSize.md, lineHeight: fontSize.md * 1.5 }
                ]}
                value={message}
                onChangeText={setMessage}
                placeholder="Start something beautiful..."
                placeholderTextColor={theme.colors.textSecondary}
                multiline
                textAlignVertical="top"
                returnKeyType="send"
                onSubmitEditing={handleKeyboardSubmit}
                {...accessibleProps.textInput(
                  'Message content',
                  'Type your message. Press send when ready.'
                )}
              />
            </View>
          </View>
        </ScrollView>

        {/* Send Button */}
        <Animated.View 
          style={[
            styles.sendButtonContainer,
            { 
              transform: [{ scale: sendButtonScale }],
              marginTop: spacing.md,
            }
          ]}
        >
          <TouchableOpacity
            style={[
              styles.sendButton,
              {
                minHeight: touchTarget.minHeight,
                opacity: userFound && message.trim() ? 1 : 0.5,
              }
            ]}
            onPress={handleSendMessage}
            disabled={isLoading('send') || !userFound || !message.trim()}
            {...accessibleProps.button(
              accessibilityLabels.sendButton,
              'Double tap to send your message'
            )}
          >
            <Text 
              style={[
                styles.sendButtonText,
                { fontSize: fontSize.md }
              ]}
            >
              {isLoading('send') ? 'Sending...' : 'Send Message'}
            </Text>
            <Feather 
              name="send" 
              size={20} 
              color="white" 
              style={{ marginLeft: spacing.xs }} 
            />
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  content: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: typography.fonts.medium,
    color: theme.colors.onBackground,
    flex: 1,
    textAlign: 'center',
  },
  form: {
    flex: 1,
  },
  inputGroup: {
    marginBottom: 24,
  },
  inputLabel: {
    fontFamily: typography.fonts.medium,
    color: theme.colors.onBackground,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceVariant,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 16,
  },
  textInput: {
    flex: 1,
    fontFamily: typography.fonts.regular,
    color: theme.colors.onBackground,
    paddingVertical: 12,
  },
  searchIndicator: {
    marginLeft: 8,
  },
  userFoundContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.successAlpha,
    borderRadius: 8,
  },
  userFoundText: {
    fontFamily: typography.fonts.medium,
    color: theme.colors.success,
  },
  errorText: {
    fontFamily: typography.fonts.regular,
    color: theme.colors.error,
  },
  messageInputContainer: {
    backgroundColor: theme.colors.surfaceVariant,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 16,
  },
  messageInput: {
    fontFamily: typography.fonts.regular,
    color: theme.colors.onBackground,
    flex: 1,
  },
  sendButtonContainer: {
    alignItems: 'center',
  },
  sendButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 16,
    width: '100%',
  },
  sendButtonText: {
    fontFamily: typography.fonts.medium,
    color: 'white',
  },
});

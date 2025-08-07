import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { SupabaseService } from '../services/supabase';
import { NetworkService } from '../services/network';
import { theme, typography } from '../utils/theme';
import { useResponsive } from '../utils/responsive';
import { accessibleProps, accessibilityLabels, focusManagement } from '../utils/accessibility';
import { calmAnimations, animationSequences, feedbackAnimations } from '../utils/motion';
import { DirectMessage, User } from '../types';

interface DirectChatScreenProps {
  user: User;
  conversationId: string;
  otherUser: { id: string; username: string; name: string };
  onBack: () => void;
}

export const DirectChatScreen: React.FC<DirectChatScreenProps> = ({
  user,
  conversationId,
  otherUser,
  onBack,
}) => {
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [typingIndicator, setTypingIndicator] = useState(false);

  const { device, spacing, fontSize, touchTarget } = useResponsive();
  
  // Animation refs
  const screenOpacity = useRef(new Animated.Value(0)).current;
  const messagesOpacity = useRef(new Animated.Value(0)).current;
  const inputContainerScale = useRef(new Animated.Value(1)).current;
  const sendButtonScale = useRef(new Animated.Value(1)).current;
  const typingOpacity = useRef(new Animated.Value(0)).current;
  
  // Refs for focus and scrolling
  const flatListRef = useRef<FlatList>(null);
  const textInputRef = useRef<TextInput>(null);
  const headerRef = useRef<View>(null);
  
  // Typing timeout
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    loadMessages();
    checkNetworkStatus();
    animateScreenIn();
    
    // Set focus to header for screen readers
    setTimeout(() => {
      focusManagement.setFocus(headerRef);
    }, 300);
    
    // Setup real-time message listening
    const subscription = SupabaseService.subscribeToConversationMessages(conversationId, (message) => {
      setMessages(prev => [...prev, message]);
      focusManagement.announce('New message received');
      
      // Animate new message
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    });

    return () => {
      subscription?.unsubscribe();
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, [conversationId]);

  const animateScreenIn = async () => {
    screenOpacity.setValue(0);
    messagesOpacity.setValue(0);
    
    await Promise.all([
      calmAnimations.fadeIn(screenOpacity, 400),
      calmAnimations.fadeIn(messagesOpacity, 600),
    ]);
  };

  const checkNetworkStatus = async () => {
    const status = await NetworkService.getCurrentStatus();
    setIsOnline(status.isConnected);
  };

  const loadMessages = async () => {
    try {
      const conversationMessages = await SupabaseService.getDirectMessages(conversationId);
      setMessages(conversationMessages);
      
      // Mark messages as read
      await SupabaseService.markMessagesAsRead(conversationId, user.id);
      
      // Scroll to bottom after loading
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: false });
      }, 100);
    } catch (error) {
      console.error('Failed to load messages:', error);
      Alert.alert('Error', 'Failed to load messages');
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async () => {
    const messageText = newMessage.trim();
    if (!messageText || sending) return;

    setSending(true);
    
    // Button animation
    feedbackAnimations.buttonPress(sendButtonScale).start();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    
    // Clear input immediately for better UX
    setNewMessage('');
    
    // Animate input container
    calmAnimations.scaleIn(inputContainerScale);

    try {
      const message = await SupabaseService.sendMessageToConversation(
        conversationId,
        user.id,
        messageText
      );
      
      setMessages(prev => [...prev, message]);
      focusManagement.announce('Message sent');
      
      // Scroll to new message
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
      
    } catch (error) {
      console.error('Failed to send message:', error);
      setNewMessage(messageText); // Restore message text
      Alert.alert('Error', 'Failed to send message. Please try again.');
      feedbackAnimations.errorShake(inputContainerScale).start();
      focusManagement.announce('Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleTextChange = (text: string) => {
    setNewMessage(text);
    
    // Handle typing indicator
    if (text.length > 0 && !typingIndicator) {
      setTypingIndicator(true);
      calmAnimations.fadeIn(typingOpacity);
    }
    
    // Reset typing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = setTimeout(() => {
      setTypingIndicator(false);
      calmAnimations.fadeOut(typingOpacity);
    }, 2000);
  };

  const formatMessageTime = (date: Date) => {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMinutes < 1) return 'now';
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  const renderMessage = ({ item, index }: { item: DirectMessage; index: number }) => {
    const isOwnMessage = item.senderId === user.id;
    const messageOpacity = useRef(new Animated.Value(0)).current;
    
    // Animate message entrance
    useEffect(() => {
      setTimeout(() => {
        calmAnimations.fadeIn(messageOpacity, 300);
      }, index * 50);
    }, []);

    return (
      <Animated.View 
        style={[
          styles.messageContainer,
          {
            opacity: messageOpacity,
            alignItems: isOwnMessage ? 'flex-end' : 'flex-start',
            marginBottom: spacing.sm,
            paddingHorizontal: spacing.md,
          }
        ]}
      >
        <View
          style={[
            styles.messageBubble,
            {
              backgroundColor: isOwnMessage 
                ? theme.colors.primary 
                : theme.colors.surfaceVariant,
              maxWidth: device.screenSize === 'small' ? '85%' : '75%',
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
            }
          ]}
          {...accessibleProps.message(
            isOwnMessage ? 'You' : otherUser.name,
            item.messageText,
            formatMessageTime(new Date(item.createdAt)),
            item.status || 'sent'
          )}
        >
          <Text 
            style={[
              styles.messageText,
              {
                color: isOwnMessage ? 'white' : theme.colors.onBackground,
                fontSize: fontSize.md,
                lineHeight: fontSize.md * 1.4,
              }
            ]}
          >
            {item.messageText}
          </Text>
          
          <View style={[styles.messageFooter, { marginTop: spacing.xs }]}>
            <Text 
              style={[
                styles.messageTime,
                {
                  color: isOwnMessage 
                    ? 'rgba(255,255,255,0.7)' 
                    : theme.colors.textSecondary,
                  fontSize: fontSize.xs,
                }
              ]}
            >
              {formatMessageTime(new Date(item.createdAt))}
            </Text>
            
            {isOwnMessage && (
              <View style={{ marginLeft: spacing.xs }}>
                <Feather 
                  name={item.status === 'read' ? 'check-circle' : 'check'}
                  size={12} 
                  color="rgba(255,255,255,0.7)" 
                />
              </View>
            )}
          </View>
        </View>
      </Animated.View>
    );
  };

  const renderTypingIndicator = () => (
    <Animated.View 
      style={[
        styles.typingContainer,
        {
          opacity: typingOpacity,
          paddingHorizontal: spacing.md,
          marginBottom: spacing.sm,
        }
      ]}
    >
      <View style={styles.typingBubble}>
        <Text style={[styles.typingText, { fontSize: fontSize.sm }]}>
          {otherUser.name} is typing...
        </Text>
      </View>
    </Animated.View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView 
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        {/* Header */}
        <Animated.View 
          ref={headerRef}
          style={[
            styles.header,
            {
              opacity: screenOpacity,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
            }
          ]}
          {...accessibleProps.header(`Chat with ${otherUser.name}`)}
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
            <Feather name="arrow-left" size={24} color={theme.colors.text} />
          </TouchableOpacity>
          
          <View style={styles.headerInfo}>
            <Text 
              style={[
                styles.headerName,
                { fontSize: fontSize.lg, lineHeight: fontSize.lg * 1.2 }
              ]}
            >
              {otherUser.name}
            </Text>
            <Text 
              style={[
                styles.headerStatus,
                { fontSize: fontSize.sm }
              ]}
            >
              @{otherUser.username}
            </Text>
          </View>
          
          {!isOnline && (
            <View 
              style={styles.offlineIndicator}
              {...accessibleProps.status('Offline', 'You are currently offline')}
            >
              <Feather name="wifi-off" size={16} color={theme.colors.warning} />
            </View>
          )}
        </Animated.View>

        {/* Messages */}
        <Animated.View 
          style={[
            styles.messagesContainer,
            { opacity: messagesOpacity }
          ]}
        >
          <FlatList
            ref={flatListRef}
            data={messages}
            renderItem={renderMessage}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[
              styles.messagesList,
              { paddingBottom: spacing.md }
            ]}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => {
              flatListRef.current?.scrollToEnd({ animated: true });
            }}
            accessible={true}
            accessibilityLabel="Messages list"
          />
          
          {typingIndicator && renderTypingIndicator()}
        </Animated.View>

        {/* Input */}
        <Animated.View 
          style={[
            styles.inputContainer,
            {
              transform: [{ scale: inputContainerScale }],
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
            }
          ]}
        >
          <View 
            style={[
              styles.inputWrapper,
              { minHeight: touchTarget.minHeight }
            ]}
          >
            <TextInput
              ref={textInputRef}
              style={[
                styles.textInput,
                { fontSize: fontSize.md, lineHeight: fontSize.md * 1.4 }
              ]}
              value={newMessage}
              onChangeText={handleTextChange}
              placeholder="Message..."
              placeholderTextColor={theme.colors.textSecondary}
              multiline
              maxLength={1000}
              returnKeyType="send"
              onSubmitEditing={handleSendMessage}
              {...accessibleProps.textInput(
                'Message input',
                'Type your message and press send'
              )}
            />
            
            <Animated.View style={{ transform: [{ scale: sendButtonScale }] }}>
              <TouchableOpacity
                style={[
                  styles.sendButton,
                  {
                    minWidth: touchTarget.minSize,
                    minHeight: touchTarget.minSize,
                    opacity: newMessage.trim() ? 1 : 0.5,
                  }
                ]}
                onPress={handleSendMessage}
                disabled={!newMessage.trim() || sending}
                {...accessibleProps.button(
                  accessibilityLabels.sendButton,
                  'Double tap to send your message'
                )}
              >
                <Feather 
                  name={sending ? 'clock' : 'send'} 
                  size={20} 
                  color={theme.colors.primary} 
                />
              </TouchableOpacity>
            </Animated.View>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  backButton: {
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerInfo: {
    flex: 1,
  },
  headerName: {
    fontFamily: typography.fonts.medium,
    color: theme.colors.text,
  },
  headerStatus: {
    fontFamily: typography.fonts.regular,
    color: theme.colors.textSecondary,
  },
  offlineIndicator: {
    padding: 8,
  },
  messagesContainer: {
    flex: 1,
  },
  messagesList: {
    flexGrow: 1,
    justifyContent: 'flex-end',
  },
  messageContainer: {
    width: '100%',
  },
  messageBubble: {
    borderRadius: 16,
    shadowColor: theme.colors.shadowLight,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  messageText: {
    fontFamily: typography.fonts.regular,
  },
  messageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  messageTime: {
    fontFamily: typography.fonts.regular,
  },
  typingContainer: {
    alignItems: 'flex-start',
  },
  typingBubble: {
    backgroundColor: theme.colors.surfaceVariant,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  typingText: {
    fontFamily: typography.fonts.regular,
    color: theme.colors.textSecondary,
    fontStyle: 'italic',
  },
  inputContainer: {
    backgroundColor: theme.colors.background,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: theme.colors.surfaceVariant,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  textInput: {
    flex: 1,
    fontFamily: typography.fonts.regular,
    color: theme.colors.onBackground,
    maxHeight: 100,
    paddingVertical: 8,
  },
  sendButton: {
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
});

import { createClient } from '@supabase/supabase-js';
import { Message, User, DirectMessage, InboxConversation } from '../types';

// Get Supabase credentials from environment variables
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://your-project.supabase.co';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'your-anon-key';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export class SupabaseService {
  // ============================================
  // CONNECTION AND HEALTH CHECKS
  // ============================================
  
  static async testConnection(): Promise<boolean> {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('id')
        .limit(1);
      
      if (error) {
        console.error('Supabase connection test failed:', error.message);
        return false;
      }
      
      console.log('✅ Supabase connected successfully!');
      return true;
    } catch (error) {
      console.error('❌ Supabase connection error:', error);
      return false;
    }
  }

  static async getDatabaseStats() {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) throw new Error('No user ID found');

      const { data, error } = await supabase.rpc('get_user_message_stats', {
        user_uuid: userId
      });
      
      if (error) throw error;
      return data[0] || {
        total_messages: 0,
        pending_messages: 0,
        sent_messages: 0,
        failed_messages: 0,
        scheduled_messages: 0
      };
    } catch (error) {
      console.error('Failed to get database stats:', error);
      return null;
    }
  }

  // ============================================
  // USER MANAGEMENT
  // ============================================
  
  static async registerUser(name: string, username: string, phone?: string): Promise<{
    user: User | null;
    usernameTaken: boolean;
    success: boolean;
    message: string;
  }> {
    try {
      const { data, error } = await supabase.rpc('upsert_user', {
        p_name: name.trim(),
        p_username: username.toLowerCase().trim(),
        p_phone: phone || null
      });

      if (error) throw error;

      const result = data[0];
      
      if (!result.success) {
        return {
          user: null,
          usernameTaken: result.username_taken,
          success: false,
          message: result.message
        };
      }

      // Fetch the created user
      const user = await this.getUserById(result.user_id);
      
      return {
        user,
        usernameTaken: false,
        success: true,
        message: result.message
      };
    } catch (error) {
      return {
        user: null,
        usernameTaken: false,
        success: false,
        message: `Failed to register user: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  static async checkUsernameAvailability(username: string): Promise<boolean> {
    try {
      const { data, error } = await supabase.rpc('check_username_availability', {
        p_username: username.toLowerCase().trim()
      });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Failed to check username availability:', error);
      return false;
    }
  }

  static async getActiveUsers(excludeUserId?: string, searchTerm?: string, limit = 50): Promise<User[]> {
    try {
      const { data, error } = await supabase.rpc('get_active_users', {
        p_exclude_user_id: excludeUserId || null,
        p_search_term: searchTerm || null,
        p_limit: limit
      });

      if (error) throw error;

      return data.map((user: any) => ({
        id: user.id,
        name: user.name,
        username: user.username,
        isVerified: true,
        lastActive: new Date(user.last_active),
        isOnline: user.is_online,
        createdAt: new Date(), // We don't have this in the function result
      }));
    } catch (error) {
      console.error('Failed to get active users:', error);
      return [];
    }
  }

  static async updateUserActivity(userId: string): Promise<void> {
    try {
      const { error } = await supabase.rpc('update_user_activity', {
        p_user_id: userId
      });

      if (error) throw error;
    } catch (error) {
      console.error('Failed to update user activity:', error);
    }
  }

  static async getUserStats(): Promise<{
    totalUsers: number;
    activeUsers24h: number;
    activeUsers7d: number;
    onlineUsers: number;
  } | null> {
    try {
      const { data, error } = await supabase.rpc('get_user_stats');

      if (error) throw error;

      const stats = data[0];
      return {
        totalUsers: parseInt(stats.total_users),
        activeUsers24h: parseInt(stats.active_users_24h),
        activeUsers7d: parseInt(stats.active_users_7d),
        onlineUsers: parseInt(stats.online_users),
      };
    } catch (error) {
      console.error('Failed to get user stats:', error);
      return null;
    }
  }
  
  static async createUser(name: string, phone?: string): Promise<User> {
    try {
      const { data, error } = await supabase
        .from('users')
        .insert({
          name: name.trim(),
          phone: phone || null,
          is_verified: phone ? false : true, // Name-only users are auto-verified
        })
        .select()
        .single();

      if (error) throw error;

      return {
        id: data.id,
        name: data.name,
        phone: data.phone,
        isVerified: data.is_verified,
        createdAt: new Date(data.created_at),
      };
    } catch (error) {
      throw new Error(`Failed to create user: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  static async getUserByPhone(phone: string): Promise<User | null> {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('phone', phone)
        .single();

      if (error) {
        if (error.code === 'PGRST116') return null; // No rows returned
        throw error;
      }

      return {
        id: data.id,
        name: data.name,
        phone: data.phone,
        isVerified: data.is_verified,
        createdAt: new Date(data.created_at),
      };
    } catch (error) {
      throw new Error(`Failed to get user: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  static async getUserById(userId: string): Promise<User | null> {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') return null;
        throw error;
      }

      return {
        id: data.id,
        name: data.name,
        phone: data.phone,
        isVerified: data.is_verified,
        createdAt: new Date(data.created_at),
      };
    } catch (error) {
      throw new Error(`Failed to get user: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  static async updateUserLastActive(userId: string): Promise<void> {
    try {
      const { error } = await supabase
        .from('users')
        .update({ last_active: new Date().toISOString() })
        .eq('id', userId);

      if (error) throw error;
    } catch (error) {
      console.error('Failed to update last active:', error);
    }
  }

  // ============================================
  // OTP VERIFICATION
  // ============================================
  
  static async storeOTP(phone: string, hashedOTP: string, expiresAt: Date): Promise<void> {
    try {
      // Clean up old OTPs for this phone
      await supabase
        .from('otp_verifications')
        .delete()
        .eq('phone', phone);

      const { error } = await supabase
        .from('otp_verifications')
        .insert({
          phone,
          hashed_otp: hashedOTP,
          expires_at: expiresAt.toISOString(),
          is_used: false,
          attempts: 0,
        });

      if (error) throw error;
    } catch (error) {
      throw new Error(`Failed to store OTP: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  static async verifyOTP(phone: string, hashedOTP: string): Promise<boolean> {
    try {
      const { data, error } = await supabase
        .from('otp_verifications')
        .select('*')
        .eq('phone', phone)
        .eq('hashed_otp', hashedOTP)
        .eq('is_used', false)
        .gt('expires_at', new Date().toISOString())
        .single();

      if (error || !data) return false;

      // Mark OTP as used
      await supabase
        .from('otp_verifications')
        .update({ is_used: true })
        .eq('id', data.id);

      return true;
    } catch (error) {
      console.error('OTP verification error:', error);
      return false;
    }
  }

  // ============================================
  // MESSAGE MANAGEMENT
  // ============================================
  
  static async syncMessages(messages: Message[]): Promise<void> {
    try {
      if (messages.length === 0) return;

      // Create or update messages in batch
      const messagesToSync = messages.map(message => ({
        id: message.id,
        sender_id: message.senderId,
        recipient_name: message.recipientName,
        text: message.text,
        deliver_after: message.deliverAfter.toISOString(),
        scheduled_for: message.deliverAfter.toISOString(),
        status: 'sent',
        priority: message.priority || 1,
        metadata: JSON.stringify(message.metadata || {}),
        updated_at: new Date().toISOString(),
      }));

      const { error } = await supabase
        .from('messages')
        .upsert(messagesToSync, {
          onConflict: 'id',
          ignoreDuplicates: false
        });

      if (error) throw error;
    } catch (error) {
      console.error('Error syncing messages to Supabase:', error);
      throw error;
    }
  }
  
  static async createMessage(message: Omit<Message, 'id' | 'createdAt' | 'updatedAt'>): Promise<Message> {
    try {
      const { data, error } = await supabase
        .from('messages')
        .insert({
          sender_id: message.senderId,
          recipient_name: message.recipientName,
          text: message.text,
          deliver_after: message.deliverAfter.toISOString(),
          scheduled_for: message.deliverAfter.toISOString(),
          status: 'pending',
          priority: message.priority || 1,
          metadata: JSON.stringify(message.metadata || {}),
        })
        .select()
        .single();

      if (error) throw error;

      return {
        id: data.id,
        senderId: data.sender_id,
        recipientName: data.recipient_name,
        text: data.text,
        deliverAfter: new Date(data.deliver_after),
        status: data.status,
        priority: data.priority,
        metadata: data.metadata,
        createdAt: new Date(data.created_at),
        updatedAt: data.updated_at ? new Date(data.updated_at) : undefined,
      };
    } catch (error) {
      throw new Error(`Failed to create message: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  static async getMessages(userId: string, status?: string, limit = 50): Promise<Message[]> {
    try {
      let query = supabase
        .from('messages')
        .select('*')
        .eq('sender_id', userId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (status) {
        query = query.eq('status', status);
      }

      const { data, error } = await query;

      if (error) throw error;

      return data.map(msg => ({
        id: msg.id,
        senderId: msg.sender_id,
        recipientName: msg.recipient_name,
        text: msg.text,
        deliverAfter: new Date(msg.deliver_after),
        status: msg.status,
        priority: msg.priority,
        metadata: msg.metadata,
        createdAt: new Date(msg.created_at),
        updatedAt: msg.updated_at ? new Date(msg.updated_at) : undefined,
      }));
    } catch (error) {
      throw new Error(`Failed to fetch messages: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  static async updateMessageStatus(messageId: string, status: 'sent' | 'delivered' | 'failed' | 'read'): Promise<void> {
    try {
      const updateData: any = {
        status,
        updated_at: new Date().toISOString()
      };

      // Set delivered_at timestamp for delivered/read status
      if (status === 'delivered' || status === 'read') {
        updateData.delivered_at = new Date().toISOString();
      }

      // Set read_at timestamp for read status
      if (status === 'read') {
        updateData.read_at = new Date().toISOString();
      }

      const { error } = await supabase
        .from('messages')
        .update(updateData)
        .eq('id', messageId);

      if (error) throw error;
    } catch (error) {
      throw new Error(`Failed to update message status: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  static async retryMessage(messageId: string): Promise<void> {
    try {
      // First get the current retry count
      const { data: currentMessage, error: fetchError } = await supabase
        .from('messages')
        .select('retry_count')
        .eq('id', messageId)
        .single();

      if (fetchError) throw fetchError;

      const { error } = await supabase
        .from('messages')
        .update({
          status: 'pending',
          retry_count: (currentMessage.retry_count || 0) + 1,
          updated_at: new Date().toISOString()
        })
        .eq('id', messageId);

      if (error) throw error;
    } catch (error) {
      throw new Error(`Failed to retry message: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  static async deleteMessage(messageId: string): Promise<void> {
    try {
      const { error } = await supabase
        .from('messages')
        .delete()
        .eq('id', messageId);

      if (error) throw error;
    } catch (error) {
      throw new Error(`Failed to delete message: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  static async getPendingMessages(limit = 10): Promise<Message[]> {
    try {
      // Get current time for comparison
      const now = new Date().toISOString();
      
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('status', 'pending')
        .lte('deliver_after', now)
        .order('priority', { ascending: true })
        .order('scheduled_for', { ascending: true })
        .limit(limit);

      if (error) throw error;

      // Filter out messages that have exceeded max retries
      const validMessages = data.filter(msg => 
        (msg.retry_count || 0) < (msg.max_retries || 3)
      );

      return validMessages.map(msg => ({
        id: msg.id,
        senderId: msg.sender_id,
        recipientName: msg.recipient_name,
        text: msg.text,
        deliverAfter: new Date(msg.deliver_after),
        status: msg.status,
        priority: msg.priority,
        metadata: msg.metadata,
        createdAt: new Date(msg.created_at),
        updatedAt: msg.updated_at ? new Date(msg.updated_at) : undefined,
      }));
    } catch (error) {
      throw new Error(`Failed to fetch pending messages: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // ============================================
  // REAL-TIME SUBSCRIPTIONS
  // ============================================
  
  static subscribeToConversationMessages(conversationId: string, onMessage: (message: DirectMessage) => void) {
    return supabase
      .channel('messages')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `sender_id=eq.${conversationId}`,
        },
        (payload) => {
          if (payload.new) {
            const msg = payload.new as any;
            onMessage({
              id: msg.id,
              conversationId: msg.conversation_id || conversationId,
              senderId: msg.sender_id,
              recipientId: msg.recipient_id,
              messageText: msg.text,
              messageType: msg.message_type || 'text',
              status: msg.status,
              deliverAfter: new Date(msg.deliver_after),
              deliveredAt: msg.delivered_at ? new Date(msg.delivered_at) : undefined,
              readAt: msg.read_at ? new Date(msg.read_at) : undefined,
              retryCount: msg.retry_count || 0,
              maxRetries: msg.max_retries || 3,
              isQueuedLocally: msg.is_queued_locally || false,
              syncStatus: msg.sync_status || 'synced',
              metadata: msg.metadata ? JSON.parse(msg.metadata) : undefined,
              createdAt: new Date(msg.created_at),
              updatedAt: msg.updated_at ? new Date(msg.updated_at) : undefined,
            });
          }
        }
      )
      .subscribe();
  }

  // ============================================
  // UTILITY FUNCTIONS
  // ============================================
  
  static async getCurrentUserId(): Promise<string | null> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      return user?.id || null;
    } catch (error) {
      console.error('Failed to get current user ID:', error);
      return null;
    }
  }

  static async cleanupExpiredOTPs(): Promise<number> {
    try {
      const { data, error } = await supabase.rpc('cleanup_expired_otps');
      if (error) throw error;
      return data || 0;
    } catch (error) {
      console.error('Failed to cleanup expired OTPs:', error);
      return 0;
    }
  }

  static async getMessageQueue(limit = 50) {
    try {
      const { data, error } = await supabase
        .from('message_queue')
        .select('*')
        .limit(limit);

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Failed to get message queue:', error);
      return [];
    }
  }

  static async getRecentDeliveries(limit = 20) {
    try {
      const { data, error } = await supabase
        .from('recent_deliveries')
        .select('*')
        .limit(limit);

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Failed to get recent deliveries:', error);
      return [];
    }
  }

  // ============================================
  // DIRECT MESSAGING FUNCTIONS
  // ============================================

  static async sendDirectMessage(
    senderId: string,
    recipientUsername: string,
    messageText: string,
    deliverAfter: Date = new Date()
  ): Promise<{
    success: boolean;
    messageId?: string;
    conversationId?: string;
    recipientExists: boolean;
    message: string;
  }> {
    try {
      const { data, error } = await supabase.rpc('send_direct_message', {
        p_sender_id: senderId,
        p_recipient_username: recipientUsername,
        p_message_text: messageText,
        p_deliver_after: deliverAfter.toISOString()
      });

      if (error) throw error;

      const result = data[0];
      return {
        success: result.success,
        messageId: result.message_id,
        conversationId: result.conversation_id,
        recipientExists: result.recipient_exists,
        message: result.message
      };
    } catch (error) {
      console.error('Failed to send direct message:', error);
      return {
        success: false,
        recipientExists: false,
        message: 'Failed to send message. Please try again.'
      };
    }
  }

  static async getUserInbox(userId: string): Promise<InboxConversation[]> {
    try {
      const { data, error } = await supabase.rpc('get_user_inbox', {
        p_user_id: userId
      });

      if (error) throw error;

      return data.map((row: any) => ({
        conversationId: row.conversation_id,
        otherUserId: row.other_user_id,
        otherUsername: row.other_username,
        otherName: row.other_name,
        lastMessageText: row.last_message_text,
        lastMessageAt: new Date(row.last_message_at),
        lastMessageSenderId: row.last_message_sender_id,
        unreadCount: parseInt(row.unread_count),
        isVisible: row.is_visible
      }));
    } catch (error) {
      console.error('Failed to get user inbox:', error);
      return [];
    }
  }

  static async getConversationMessages(
    conversationId: string,
    userId: string,
    limit: number = 50,
    offset: number = 0
  ): Promise<DirectMessage[]> {
    try {
      const { data, error } = await supabase.rpc('get_conversation_messages', {
        p_conversation_id: conversationId,
        p_user_id: userId,
        p_limit: limit,
        p_offset: offset
      });

      if (error) throw error;

      return data.map((row: any) => ({
        id: row.message_id,
        conversationId: conversationId,
        senderId: row.sender_id,
        recipientId: null, // Will be filled by conversation context
        messageText: row.message_text,
        messageType: row.message_type,
        status: row.status,
        deliverAfter: new Date(), // Not returned by function
        deliveredAt: row.delivered_at ? new Date(row.delivered_at) : undefined,
        readAt: row.read_at ? new Date(row.read_at) : undefined,
        retryCount: 0,
        maxRetries: 3,
        isQueuedLocally: false,
        syncStatus: 'synced' as const,
        createdAt: new Date(row.created_at)
      }));
    } catch (error) {
      console.error('Failed to get conversation messages:', error);
      return [];
    }
  }

  static async checkUsernameExists(username: string): Promise<boolean> {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('id')
        .eq('username', username)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      return !!data;
    } catch (error) {
      console.error('Failed to check username:', error);
      return false;
    }
  }

  // Additional direct messaging methods for responsive screens
  static async searchUserByUsername(username: string): Promise<User | null> {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('id, username, name, phone, created_at, last_active')
        .eq('username', username)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      
      if (!data) return null;
      
      return {
        id: data.id,
        username: data.username,
        name: data.name,
        phone: data.phone,
        createdAt: new Date(data.created_at),
        lastActive: data.last_active ? new Date(data.last_active) : undefined
      };
    } catch (error) {
      console.error('Failed to search user by username:', error);
      return null;
    }
  }

  static async createDirectConversation(
    senderId: string,
    recipientId: string,
    messageText: string
  ): Promise<{ id: string }> {
    try {
      // Use the existing sendDirectMessage method which handles conversation creation
      const recipient = await this.getUserById(recipientId);
      if (!recipient?.username) {
        throw new Error('Recipient not found');
      }

      const result = await this.sendDirectMessage(senderId, recipient.username, messageText);
      
      if (!result.success || !result.conversationId) {
        throw new Error(result.message);
      }
      
      return { id: result.conversationId };
    } catch (error) {
      console.error('Failed to create direct conversation:', error);
      throw error;
    }
  }

  static async getDirectMessages(conversationId: string): Promise<DirectMessage[]> {
    try {
      // Use the existing getConversationMessages method
      const messages = await this.getConversationMessages(conversationId, '', 50, 0);
      return messages;
    } catch (error) {
      console.error('Failed to get direct messages:', error);
      return [];
    }
  }

  // Method for sending messages to existing conversations
  static async sendMessageToConversation(
    conversationId: string,
    senderId: string,
    content: string
  ): Promise<DirectMessage> {
    try {
      const { data, error } = await supabase
        .from('direct_messages')
        .insert({
          conversation_id: conversationId,
          sender_id: senderId,
          message_text: content,
          message_type: 'text',
          status: 'sent'
        })
        .select()
        .single();

      if (error) throw error;

      return {
        id: data.id,
        conversationId: data.conversation_id,
        senderId: data.sender_id,
        recipientId: data.recipient_id,
        messageText: data.message_text,
        messageType: data.message_type,
        status: data.status,
        deliverAfter: new Date(),
        deliveredAt: data.delivered_at ? new Date(data.delivered_at) : undefined,
        readAt: data.read_at ? new Date(data.read_at) : undefined,
        retryCount: 0,
        maxRetries: 3,
        isQueuedLocally: false,
        syncStatus: 'synced' as const,
        createdAt: new Date(data.created_at)
      };
    } catch (error) {
      console.error('Failed to send direct message:', error);
      throw error;
    }
  }

  static subscribeToDirectMessages(conversationId: string, onMessage: (message: DirectMessage) => void) {
    try {
      const subscription = supabase
        .channel(`messages:${conversationId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'direct_messages',
            filter: `conversation_id=eq.${conversationId}`
          },
          (payload) => {
            const data = payload.new as any;
            onMessage({
              id: data.id,
              conversationId: data.conversation_id,
              senderId: data.sender_id,
              recipientId: data.recipient_id,
              messageText: data.message_text,
              messageType: data.message_type,
              status: data.status,
              deliverAfter: new Date(),
              deliveredAt: data.delivered_at ? new Date(data.delivered_at) : undefined,
              readAt: data.read_at ? new Date(data.read_at) : undefined,
              retryCount: 0,
              maxRetries: 3,
              isQueuedLocally: false,
              syncStatus: 'synced' as const,
              createdAt: new Date(data.created_at)
            });
          }
        )
        .subscribe();

      return subscription;
    } catch (error) {
      console.error('Failed to subscribe to messages:', error);
      return null;
    }
  }

  static async markMessagesAsRead(conversationId: string, userId: string): Promise<void> {
    try {
      const { error } = await supabase
        .from('direct_messages')
        .update({ read_at: new Date().toISOString() })
        .eq('conversation_id', conversationId)
        .neq('sender_id', userId)
        .is('read_at', null);

      if (error) throw error;
    } catch (error) {
      console.error('Failed to mark messages as read:', error);
    }
  }
}

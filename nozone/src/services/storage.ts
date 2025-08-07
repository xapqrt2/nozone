import AsyncStorage from '@react-native-async-storage/async-storage';
import { Message, User, AppSettings } from '../types';

const KEYS = {
  MESSAGES: '@nozone_messages',
  USER: '@nozone_user',
  SETTINGS: '@nozone_settings',
  LAST_SYNC: '@nozone_last_sync',
};

export class StorageService {
  // Messages
  static async getMessages(userId?: string): Promise<Message[]> {
    try {
      const messagesJson = await AsyncStorage.getItem(KEYS.MESSAGES);
      if (!messagesJson) return [];
      
      const messages = JSON.parse(messagesJson);
      return messages.map((msg: any) => ({
        ...msg,
        deliverAfter: new Date(msg.deliverAfter),
        createdAt: new Date(msg.createdAt),
        updatedAt: msg.updatedAt ? new Date(msg.updatedAt) : undefined,
      }));
    } catch (error) {
      console.error('Error getting messages from storage:', error);
      return [];
    }
  }

  static async saveMessages(messages: Message[]): Promise<void> {
    try {
      const messagesJson = JSON.stringify(messages);
      await AsyncStorage.setItem(KEYS.MESSAGES, messagesJson);
    } catch (error) {
      console.error('Error saving messages to storage:', error);
      throw error;
    }
  }

  static async addMessage(message: Message): Promise<void> {
    try {
      const messages = await this.getMessages();
      messages.unshift(message); // Add to beginning
      await this.saveMessages(messages);
    } catch (error) {
      console.error('Error adding message to storage:', error);
      throw error;
    }
  }

  static async updateMessage(messageId: string, updates: Partial<Message>): Promise<void>;
  static async updateMessage(userId: string, messageId: string, updates: Partial<Message>): Promise<void>;
  static async updateMessage(messageIdOrUserId: string, updatesOrMessageId?: string | Partial<Message>, updates?: Partial<Message>): Promise<void> {
    try {
      // Handle both signatures
      const messageId = typeof updatesOrMessageId === 'string' && typeof updatesOrMessageId === 'string' && updates 
        ? updatesOrMessageId as string
        : messageIdOrUserId;
      const messageUpdates = updates || (typeof updatesOrMessageId === 'object' ? updatesOrMessageId : {}) as Partial<Message>;

      const messages = await this.getMessages();
      const messageIndex = messages.findIndex(msg => msg.id === messageId);
      
      if (messageIndex >= 0) {
        messages[messageIndex] = { 
          ...messages[messageIndex], 
          ...messageUpdates,
          updatedAt: new Date()
        };
        await this.saveMessages(messages);
      }
    } catch (error) {
      console.error('Error updating message in storage:', error);
      throw error;
    }
  }

  static async deleteMessage(messageId: string): Promise<void>;
  static async deleteMessage(userId: string, messageId: string): Promise<void>;
  static async deleteMessage(messageIdOrUserId: string, messageId?: string): Promise<void> {
    try {
      const id = messageId || messageIdOrUserId;
      const messages = await this.getMessages();
      const filteredMessages = messages.filter(msg => msg.id !== id);
      await this.saveMessages(filteredMessages);
    } catch (error) {
      console.error('Error deleting message from storage:', error);
      throw error;
    }
  }

  static async saveMessage(userId: string, message: Message): Promise<void> {
    try {
      await this.addMessage(message);
    } catch (error) {
      console.error('Error saving message:', error);
      throw error;
    }
  }

  static async clearMessages(userId: string): Promise<void> {
    try {
      await this.saveMessages([]);
    } catch (error) {
      console.error('Error clearing messages:', error);
      throw error;
    }
  }

  // User
  static async getUser(): Promise<User | null> {
    try {
      const userJson = await AsyncStorage.getItem(KEYS.USER);
      if (!userJson) return null;
      
      const user = JSON.parse(userJson);
      return {
        ...user,
        createdAt: new Date(user.createdAt),
      };
    } catch (error) {
      console.error('Error getting user from storage:', error);
      return null;
    }
  }

  static async saveUser(user: User): Promise<void> {
    try {
      const userJson = JSON.stringify(user);
      await AsyncStorage.setItem(KEYS.USER, userJson);
    } catch (error) {
      console.error('Error saving user to storage:', error);
      throw error;
    }
  }

  static async clearUser(): Promise<void> {
    try {
      await AsyncStorage.removeItem(KEYS.USER);
    } catch (error) {
      console.error('Error clearing user from storage:', error);
      throw error;
    }
  }

  // Settings
  static async getSettings(): Promise<AppSettings> {
    try {
      const settingsJson = await AsyncStorage.getItem(KEYS.SETTINGS);
      if (!settingsJson) {
        return {
          autoSync: true,
          darkMode: true,
          notificationsEnabled: true,
          retryFailedMessages: true,
          maxRetryAttempts: 3,
        };
      }
      
      return JSON.parse(settingsJson);
    } catch (error) {
      console.error('Error getting settings from storage:', error);
      return {
        autoSync: true,
        darkMode: true,
        notificationsEnabled: true,
        retryFailedMessages: true,
        maxRetryAttempts: 3,
      };
    }
  }

  static async saveSettings(settings: AppSettings): Promise<void> {
    try {
      const settingsJson = JSON.stringify(settings);
      await AsyncStorage.setItem(KEYS.SETTINGS, settingsJson);
    } catch (error) {
      console.error('Error saving settings to storage:', error);
      throw error;
    }
  }

  // Last sync timestamp
  static async getLastSync(): Promise<Date | null> {
    try {
      const lastSyncJson = await AsyncStorage.getItem(KEYS.LAST_SYNC);
      return lastSyncJson ? new Date(JSON.parse(lastSyncJson)) : null;
    } catch (error) {
      console.error('Error getting last sync from storage:', error);
      return null;
    }
  }

  static async setLastSync(date: Date): Promise<void> {
    try {
      const lastSyncJson = JSON.stringify(date.toISOString());
      await AsyncStorage.setItem(KEYS.LAST_SYNC, lastSyncJson);
    } catch (error) {
      console.error('Error setting last sync in storage:', error);
      throw error;
    }
  }

  // Clear all data
  static async clearAllData(): Promise<void> {
    try {
      await AsyncStorage.multiRemove([
        KEYS.MESSAGES,
        KEYS.USER,
        KEYS.SETTINGS,
        KEYS.LAST_SYNC,
      ]);
    } catch (error) {
      console.error('Error clearing all data from storage:', error);
      throw error;
    }
  }

  // New enhanced methods for the improved settings screen
  static async getAppSettings(): Promise<any> {
    return this.getSettings();
  }

  static async saveAppSettings(settings: any): Promise<void> {
    return this.saveSettings(settings);
  }

  static async exportUserData(userId: string): Promise<any> {
    try {
      const messages = await this.getMessages(userId);
      const user = await this.getUser();
      const settings = await this.getSettings();
      const lastSync = await this.getLastSync();

      return {
        user,
        messages,
        settings,
        lastSync,
        exportedAt: new Date().toISOString(),
        version: '1.0.0',
      };
    } catch (error) {
      console.error('Error exporting user data:', error);
      throw error;
    }
  }
}

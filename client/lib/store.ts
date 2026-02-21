import { create } from "zustand";

interface ChatState {
    activeConversationId: string | null;
    setActiveConversationId: (id: string | null) => void;
    conversations: any[];
    setConversations: (conversations: any[] | ((prev: any[]) => any[])) => void;
    friends: any[];
    setFriends: (friends: any[] | ((prev: any[]) => any[])) => void;
    showSuggestions: boolean;
    setShowSuggestions: (show: boolean) => void;
    // Unread message counts per conversation
    unreadCounts: Record<string, number>;
    incrementUnread: (conversationId: string) => void;
    clearUnread: (conversationId: string) => void;
    // Online tracking
    onlineUsers: Set<string>;
    setOnlineUsers: (users: string[]) => void;
    addUserOnline: (userId: string) => void;
    removeUserOffline: (userId: string) => void;
    // Call state
    call: {
        isIncoming: boolean;
        isOutgoing: boolean;
        active: boolean;
        partner: any;
        type: "audio" | "video";
        signal?: any;
    } | null;
    setCall: (call: any) => void;
    endCall: () => void;
    // Typing status per conversation
    typingStatus: Record<string, boolean>;
    setTyping: (conversationId: string, isTyping: boolean) => void;
}

export const useChatStore = create<ChatState>((set) => ({
    activeConversationId: null,
    setActiveConversationId: (id) => set((state) => ({
        activeConversationId: id,
        // Auto-clear unread when opening a conversation
        unreadCounts: id 
            ? { ...state.unreadCounts, [id]: 0 }
            : state.unreadCounts,
    })),
    conversations: [],
    setConversations: (conversations) => 
        set((state) => ({ 
            conversations: typeof conversations === 'function' 
                ? conversations(state.conversations) 
                : conversations 
        })),
    friends: [],
    setFriends: (friends) => 
        set((state) => ({ 
            friends: typeof friends === 'function' 
                ? friends(state.friends) 
                : friends 
        })),
    showSuggestions: false,
    setShowSuggestions: (show) => set({ showSuggestions: show }),
    unreadCounts: {},
    incrementUnread: (conversationId) =>
        set((state) => ({
            unreadCounts: {
                ...state.unreadCounts,
                [conversationId]: (state.unreadCounts[conversationId] || 0) + 1,
            },
        })),
    clearUnread: (conversationId) =>
        set((state) => ({
            unreadCounts: {
                ...state.unreadCounts,
                [conversationId]: 0,
            },
        })),
    onlineUsers: new Set(),
    setOnlineUsers: (users) => set({ onlineUsers: new Set(users) }),
    addUserOnline: (userId) => set((state) => {
        const next = new Set(state.onlineUsers);
        next.add(userId);
        return { onlineUsers: next };
    }),
    removeUserOffline: (userId) => set((state) => {
        const next = new Set(state.onlineUsers);
        next.delete(userId);
        return { onlineUsers: next };
    }),
    call: null,
    setCall: (call) => set((state) => ({ 
        call: typeof call === 'function' ? call(state.call) : call 
    })),
    endCall: () => set({ call: null }),
    typingStatus: {},
    setTyping: (conversationId, isTyping) =>
        set((state) => ({
            typingStatus: {
                ...state.typingStatus,
                [conversationId]: isTyping,
            },
        })),
}));

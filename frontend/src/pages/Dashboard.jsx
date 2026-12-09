import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiLogOut, FiBell, FiWifi, FiWifiOff } from "react-icons/fi";

import api from "../services/api";
import { connectSocket, getSocket, disconnectSocket } from "../services/socket";
import {
  requestNotificationPermission,
  showNotification,
} from "../services/notification";

import ChatSidebar from "../components/ChatSidebar";
import ChatWindow from "../components/ChatWindow";
import NewChatModal from "../components/NewChatModal";
import CreateGroupModal from "../components/CreateGroupModal";
import GroupInfoModal from "../components/GroupInfoModal";

import "./Dashboard.css";

const PAGE_SIZE = 30;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const getId = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value;

  return value._id?.toString?.() || value.id?.toString?.() || "";
};

const addMessage = (previous, message) => {
  const id = getId(message);

  if (id && previous.some((item) => getId(item) === id)) {
    return previous;
  }

  return [...previous, message];
};

const getDirectId = (id1, id2) => [id1, id2].sort().join("_");

function Dashboard() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);

  const [conversations, setConversations] = useState([]);
  const [availableUsers, setAvailableUsers] = useState([]);

  const [selectedUser, setSelectedUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");

  const [groups, setGroups] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState(null);

  const [loading, setLoading] = useState(true);
  const [conversationsLoading, setConversationsLoading] = useState(false);
  const [groupsLoading, setGroupsLoading] = useState(false);
  const [usersLoading, setUsersLoading] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [olderLoading, setOlderLoading] = useState(false);
  const [sending, setSending] = useState(false);

  const [creatingGroup, setCreatingGroup] = useState(false);
  const [addingMembers, setAddingMembers] = useState(false);
  const [groupInfoLoading, setGroupInfoLoading] = useState(false);

  const [isNewChatOpen, setIsNewChatOpen] = useState(false);
  const [isGroupOpen, setIsGroupOpen] = useState(false);
  const [isInfoOpen, setIsInfoOpen] = useState(false);

  const [socketConnected, setSocketConnected] = useState(false);
  const [typingUser, setTypingUser] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);

  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);

  const [error, setError] = useState("");

  const userRef = useRef("");
  const selectedUserRef = useRef(null);
  const selectedGroupRef = useRef(null);
  const socketRef = useRef(null);

  const typingTimer = useRef(null);
  const searchTimer = useRef(null);
  const processedGroupMessagesRef = useRef(new Set());

  useEffect(() => {
    userRef.current = getId(user);
  }, [user]);

  useEffect(() => {
    selectedUserRef.current = selectedUser;
  }, [selectedUser]);

  useEffect(() => {
    selectedGroupRef.current = selectedGroup;
  }, [selectedGroup]);

  // Fetch conversations without showing loader during background updates
  const fetchConversations = useCallback(async (silent = false) => {
    try {
      if (!silent) {
        setConversationsLoading(true);
      }

      const res = await api.get("/messages/conversations");

      setConversations(res.data?.conversations || []);
    } catch (err) {
      console.error("Conversations:", err);
      setError(err.response?.data?.message || "Unable to load chats.");
    } finally {
      if (!silent) {
        setConversationsLoading(false);
      }
    }
  }, []);

  const fetchGroups = useCallback(async () => {
    try {
      setGroupsLoading(true);

      const res = await api.get("/groups");
      const data = res.data?.groups || [];

      setGroups(data);
      return data;
    } catch (err) {
      console.error("Groups:", err);
      setError(err.response?.data?.message || "Unable to load groups.");
      return [];
    } finally {
      setGroupsLoading(false);
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    try {
      setUsersLoading(true);

      const res = await api.get("/users");
      const data = res.data?.users || [];

      setAvailableUsers(data.filter((item) => getId(item) !== userRef.current));
    } catch (err) {
      console.error("Users:", err);
      setError(err.response?.data?.message || "Unable to load users.");
    } finally {
      setUsersLoading(false);
    }
  }, []);

  // Fetch private messages
  const fetchMessages = useCallback(
    async (userId, cursor = null, append = false) => {
      if (!userId) return [];

      try {
        if (append) {
          setOlderLoading(true);
        } else {
          setMessagesLoading(true);
        }

        const params = { limit: PAGE_SIZE };

        if (cursor?.before) {
          params.before = cursor.before;
          params.beforeId = cursor.beforeId;
        }

        const res = await api.get(`/messages/${userId}`, { params });
        const data = res.data?.messages || [];
        const pagination = res.data?.pagination;

        setMessages((previous) => {
          if (!append) return data;

          const ids = new Set(previous.map(getId));
          const older = data.filter((item) => !ids.has(getId(item)));

          return [...older, ...previous];
        });

        setHasMoreMessages(
          Boolean(pagination?.hasMore ?? data.length === PAGE_SIZE),
        );

        setNextCursor(pagination?.nextCursor || null);

        return data;
      } catch (err) {
        console.error("Messages:", err);
        setError(err.response?.data?.message || "Unable to load messages.");
        return [];
      } finally {
        setMessagesLoading(false);
        setOlderLoading(false);
      }
    },
    [],
  );

  // Fetch group messages
  const fetchGroupMessages = useCallback(
    async (groupId, cursor = null, append = false) => {
      if (!groupId) return [];

      try {
        if (append) {
          setOlderLoading(true);
        } else {
          setMessagesLoading(true);
        }

        const params = { limit: PAGE_SIZE };

        if (cursor?.before) {
          params.before = cursor.before;
          params.beforeId = cursor.beforeId;
        }

        const res = await api.get(`/messages/groups/${groupId}`, {
          params,
        });

        const data = res.data?.messages || [];
        const pagination = res.data?.pagination;
        const groupData = res.data?.conversation;

        setMessages((previous) => {
          if (!append) return data;

          const ids = new Set(previous.map(getId));
          const older = data.filter((item) => !ids.has(getId(item)));

          return [...older, ...previous];
        });

        setHasMoreMessages(
          Boolean(pagination?.hasMore ?? data.length === PAGE_SIZE),
        );

        setNextCursor(pagination?.nextCursor || null);

        if (groupData) {
          setSelectedGroup((previous) => {
            if (!previous || getId(previous) !== groupId) {
              return previous;
            }

            const updated = {
              ...previous,
              ...groupData,
              unreadCount: Number(previous.unreadCount) || 0,
            };

            selectedGroupRef.current = updated;
            return updated;
          });
        }

        return data;
      } catch (err) {
        console.error("Group messages:", err);
        setError(
          err.response?.data?.message || "Unable to load group messages.",
        );
        return [];
      } finally {
        setMessagesLoading(false);
        setOlderLoading(false);
      }
    },
    [],
  );

  // Mark private messages as read
  const markRead = useCallback((senderId) => {
    const socket = socketRef.current || getSocket();

    if (socket && senderId) {
      socket.emit("mark_messages_read", { senderId });
    }
  }, []);

  // Mark private messages as delivered
  const markDelivered = useCallback((messageId) => {
    const socket = socketRef.current || getSocket();

    if (socket && messageId) {
      socket.emit("message_delivered", { messageId });
    }
  }, []);

  // Mark group messages as read
  const markGroupRead = useCallback((groupId) => {
    const socket = socketRef.current || getSocket();

    if (socket && groupId) {
      socket.emit("mark_group_messages_read", { groupId });
    }
  }, []);

  // Mark group messages as delivered
  const markGroupDelivered = useCallback((messageId) => {
    const socket = socketRef.current || getSocket();

    if (socket && messageId) {
      socket.emit("group_message_delivered", { messageId });
    }
  }, []);

  // Handle private messages
  const handlePrivateMessage = useCallback(
    (message) => {
      if (!message) return;

      const senderId = getId(message.sender || message.senderId);
      const receiverId = getId(message.receiver || message.receiverId);
      const incoming = receiverId === userRef.current;

      const otherId = incoming ? senderId : receiverId;

      const active =
        !selectedGroupRef.current && getId(selectedUserRef.current) === otherId;

      if (active) {
        setMessages((previous) => addMessage(previous, message));

        if (incoming) {
          markDelivered(getId(message));
          markRead(senderId);
        }
      } else if (incoming) {
        showNotification({
          title: `New message from ${message.sender?.username || "Someone"}`,
          body: message.text || "You received an attachment.",
          tag: `chat-${senderId}`,
        });
      }

      // Background update: do not show conversation loading screen
      fetchConversations(true);
    },
    [fetchConversations, markDelivered, markRead],
  );

  // Handle group messages and unread counts
  const handleGroupMessage = useCallback(
    (message) => {
      if (!message) return;

      const groupId = getId(message.conversationId || message.groupId);
      const senderId = getId(message.sender);
      const incoming = senderId !== userRef.current;
      const active = getId(selectedGroupRef.current) === groupId;
      const messageId = getId(message);

      const alreadyProcessed =
        messageId && processedGroupMessagesRef.current.has(messageId);

      if (messageId && !alreadyProcessed) {
        processedGroupMessagesRef.current.add(messageId);

        if (processedGroupMessagesRef.current.size > 1000) {
          const firstId = processedGroupMessagesRef.current
            .values()
            .next().value;
          processedGroupMessagesRef.current.delete(firstId);
        }
      }

      if (active) {
        setMessages((previous) => addMessage(previous, message));

        if (incoming) {
          markGroupDelivered(messageId);
          markGroupRead(groupId);
        }
      } else if (incoming && !alreadyProcessed) {
        showNotification({
          title: `${message.groupName || "Group"} • ${message.sender?.username || "Someone"}`,
          body: message.text || "You received an attachment.",
          tag: `group-${groupId}`,
        });
      }

      setGroups((previous) =>
        previous.map((group) => {
          if (getId(group) !== groupId) return group;

          const currentUnread = Number(group.unreadCount) || 0;
          const shouldIncrement = incoming && !active && !alreadyProcessed;

          return {
            ...group,
            lastMessage: message,
            lastMessageAt: message.createdAt,
            unreadCount:
              active && incoming
                ? 0
                : shouldIncrement
                  ? currentUnread + 1
                  : currentUnread,
          };
        }),
      );

      if (active && incoming) {
        setSelectedGroup((previous) => {
          if (!previous || getId(previous) !== groupId) return previous;

          const updated = {
            ...previous,
            lastMessage: message,
            lastMessageAt: message.createdAt,
            unreadCount: 0,
          };

          selectedGroupRef.current = updated;
          return updated;
        });
      }
    },
    [markGroupDelivered, markGroupRead],
  );

  // Initialize dashboard and socket
  useEffect(() => {
    let active = true;
    let socket;

    const init = async () => {
      try {
        setLoading(true);
        setError("");

        const res = await api.get("/auth/me");
        const currentUser = res.data?.user || res.data;

        if (!active) return;

        setUser(currentUser);
        userRef.current = getId(currentUser);

        await Promise.all([fetchConversations(), fetchGroups()]);

        if (!active) return;

        socket = connectSocket();
        socketRef.current = socket;

        if (!socket) return;

        const onConnect = () => {
          if (!active) return;
          setSocketConnected(true);
          fetchGroups();
        };

        const onDisconnect = () => {
          if (active) setSocketConnected(false);
        };

        const onConnectError = (err) => {
          console.error("Socket:", err);
          if (active) setSocketConnected(false);
        };

        const onPrivateMessage = (message) => {
          if (active) handlePrivateMessage(message);
        };

        const onGroupMessage = (message) => {
          if (active) handleGroupMessage(message);
        };

        // Update online and offline status
        const onStatus = ({ userId, isOnline, lastSeen }) => {
          if (!active) return;

          const id = getId(userId);

          const updateUser = (item) =>
            getId(item) === id
              ? { ...item, isOnline, lastSeen, lastseen: lastSeen }
              : item;

          setAvailableUsers((prev) => prev.map(updateUser));
          setSelectedUser((prev) => (prev ? updateUser(prev) : prev));

          setConversations((prev) =>
            prev.map((item) => {
              const person = item.user || item;

              return getId(person) === id
                ? { ...item, user: updateUser(person) }
                : item;
            }),
          );

          setGroups((prev) =>
            prev.map((group) => ({
              ...group,
              members: (group.members || []).map(updateUser),
            })),
          );

          setSelectedGroup((prev) =>
            prev
              ? {
                  ...prev,
                  members: (prev.members || []).map(updateUser),
                }
              : prev,
          );
        };

        // Private typing indicator
        const onPrivateTyping = ({
          userId,
          username,
          isTyping,
          conversationId,
        }) => {
          if (!active || selectedGroupRef.current) return;

          const selectedId = getId(selectedUserRef.current);

          if (!selectedId || getId(userId) !== selectedId) return;

          const expectedId = getDirectId(userRef.current, selectedId);

          if (conversationId && conversationId !== expectedId) return;

          setTypingUser(isTyping ? username || "User" : null);
        };

        // Group typing indicator
        const onGroupTyping = ({ groupId, userId, username, isTyping }) => {
          if (!active) return;

          if (getId(groupId) !== getId(selectedGroupRef.current)) return;
          if (getId(userId) === userRef.current) return;

          setTypingUser(isTyping ? username || "Someone" : null);
        };

        // Private message delivery and read status
        const onMessageStatus = ({ messageId, isDelivered, isRead }) => {
          if (!active) return;

          setMessages((prev) =>
            prev.map((message) =>
              getId(message) === getId(messageId)
                ? { ...message, isDelivered, isRead }
                : message,
            ),
          );
        };

        const onMessagesRead = ({ messageIds }) => {
          if (!active || !Array.isArray(messageIds)) return;

          const ids = new Set(messageIds.map(getId));

          setMessages((prev) =>
            prev.map((message) =>
              ids.has(getId(message))
                ? { ...message, isDelivered: true, isRead: true }
                : message,
            ),
          );
        };

        // Group message delivery and read status
        const onGroupStatus = ({ messageId, deliveredTo, readBy }) => {
          if (!active) return;

          setMessages((prev) =>
            prev.map((message) =>
              getId(message) === getId(messageId)
                ? {
                    ...message,
                    deliveredTo: deliveredTo || [],
                    readBy: readBy || [],
                  }
                : message,
            ),
          );
        };

        const onGroupRead = ({ messageIds, readerId }) => {
          if (!active || !Array.isArray(messageIds)) return;

          const ids = new Set(messageIds.map(getId));

          setMessages((prev) =>
            prev.map((message) =>
              ids.has(getId(message))
                ? {
                    ...message,
                    readBy: [
                      ...new Set([
                        ...(message.readBy || []).map(getId),
                        getId(readerId),
                      ]),
                    ],
                  }
                : message,
            ),
          );
        };

        // Group created event
        const onGroupCreated = ({ group }) => {
          if (!active || !group) return;

          setGroups((prev) => [
            { ...group, unreadCount: Number(group.unreadCount) || 0 },
            ...prev.filter((item) => getId(item) !== getId(group)),
          ]);
        };

        // Group members added event
        const onMembersAdded = ({ group }) => {
          if (!active || !group) return;

          setGroups((prev) =>
            prev.map((item) =>
              getId(item) === getId(group)
                ? {
                    ...group,
                    unreadCount: Number(item.unreadCount) || 0,
                  }
                : item,
            ),
          );

          setSelectedGroup((prev) => {
            if (!prev || getId(prev) !== getId(group)) return prev;

            const updated = {
              ...group,
              unreadCount: Number(prev.unreadCount) || 0,
            };

            selectedGroupRef.current = updated;
            return updated;
          });
        };

        const onError = (data) => {
          if (active) {
            setError(data?.message || "Message could not be sent.");
          }
        };

        // Register socket events
        socket.on("connect", onConnect);
        socket.on("disconnect", onDisconnect);
        socket.on("connect_error", onConnectError);
        socket.on("new_private_message", onPrivateMessage);
        socket.on("new_group_message", onGroupMessage);
        socket.on("user_status_changed", onStatus);
        socket.on("user_typing", onPrivateTyping);
        socket.on("group_user_typing", onGroupTyping);
        socket.on("message_status_updated", onMessageStatus);
        socket.on("messages_read", onMessagesRead);
        socket.on("group_message_status_updated", onGroupStatus);
        socket.on("group_messages_read", onGroupRead);
        socket.on("group_created", onGroupCreated);
        socket.on("group_members_added", onMembersAdded);
        socket.on("message_error", onError);

        if (socket.connected) setSocketConnected(true);

        socket._dashboardHandlers = {
          onConnect,
          onDisconnect,
          onConnectError,
          onPrivateMessage,
          onGroupMessage,
          onStatus,
          onPrivateTyping,
          onGroupTyping,
          onMessageStatus,
          onMessagesRead,
          onGroupStatus,
          onGroupRead,
          onGroupCreated,
          onMembersAdded,
          onError,
        };
      } catch (err) {
        console.error("Dashboard:", err);

        if (err.response?.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("authToken");
          navigate("/login");
          return;
        }

        if (active) {
          setError(err.response?.data?.message || "Unable to load dashboard.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    init();

    return () => {
      active = false;

      clearTimeout(typingTimer.current);
      clearTimeout(searchTimer.current);

      const current = socket || socketRef.current;
      const h = current?._dashboardHandlers;

      if (current && h) {
        current.off("connect", h.onConnect);
        current.off("disconnect", h.onDisconnect);
        current.off("connect_error", h.onConnectError);
        current.off("new_private_message", h.onPrivateMessage);
        current.off("new_group_message", h.onGroupMessage);
        current.off("user_status_changed", h.onStatus);
        current.off("user_typing", h.onPrivateTyping);
        current.off("group_user_typing", h.onGroupTyping);
        current.off("message_status_updated", h.onMessageStatus);
        current.off("messages_read", h.onMessagesRead);
        current.off("group_message_status_updated", h.onGroupStatus);
        current.off("group_messages_read", h.onGroupRead);
        current.off("group_created", h.onGroupCreated);
        current.off("group_members_added", h.onMembersAdded);
        current.off("message_error", h.onError);
        delete current._dashboardHandlers;
      }

      disconnectSocket();
      socketRef.current = null;
    };
  }, [
    fetchConversations,
    fetchGroups,
    handlePrivateMessage,
    handleGroupMessage,
    navigate,
  ]);

  // Select private conversation
  const selectUser = useCallback(
    async (selected) => {
      if (!selected) return;

      setIsInfoOpen(false);
      setSelectedGroup(null);
      selectedGroupRef.current = null;

      setSelectedUser(selected);
      selectedUserRef.current = selected;

      setMessages([]);
      setNewMessage("");
      setTypingUser(null);
      setSearchQuery("");
      setSearchResults([]);
      setHasMoreMessages(false);
      setNextCursor(null);
      setError("");

      const data = await fetchMessages(getId(selected));

      data.forEach((message) => {
        const receiverId = getId(message.receiver || message.receiverId);
        const senderId = getId(message.sender || message.senderId);

        if (receiverId === userRef.current) {
          markDelivered(getId(message));
          markRead(senderId);
        }
      });

      // Update list silently without showing its loader
      fetchConversations(true);
    },
    [fetchMessages, fetchConversations, markDelivered, markRead],
  );

  // Select group conversation
  const selectGroup = useCallback(
    async (group) => {
      if (!group) return;

      setIsInfoOpen(false);
      setSelectedUser(null);
      selectedUserRef.current = null;

      const openedGroup = { ...group, unreadCount: 0 };

      setSelectedGroup(openedGroup);
      selectedGroupRef.current = openedGroup;

      setGroups((previous) =>
        previous.map((item) =>
          getId(item) === getId(group) ? { ...item, unreadCount: 0 } : item,
        ),
      );

      setMessages([]);
      setNewMessage("");
      setTypingUser(null);
      setSearchQuery("");
      setSearchResults([]);
      setHasMoreMessages(false);
      setNextCursor(null);
      setError("");

      const groupId = getId(group);
      const socket = socketRef.current || getSocket();

      if (socket?.connected) {
        socket.emit("join_group", { groupId }, (result) => {
          if (!result?.success) {
            setError(result?.message || "Unable to join group.");
          }
        });
      }

      const data = await fetchGroupMessages(groupId);

      data.forEach((message) => {
        if (getId(message.sender) !== userRef.current) {
          markGroupDelivered(getId(message));
        }
      });

      markGroupRead(groupId);
    },
    [fetchGroupMessages, markGroupDelivered, markGroupRead],
  );

  const openNewChat = async () => {
    setIsNewChatOpen(true);
    await fetchUsers();
  };

  const startNewChat = (selected) => {
    setIsNewChatOpen(false);
    selectUser(selected);
  };

  const openGroup = async () => {
    setIsGroupOpen(true);
    await fetchUsers();
  };

  // Create group
  const createGroup = async (payload) => {
    try {
      setCreatingGroup(true);
      setError("");

      const res = await api.post("/groups", {
        name: payload.name,
        members: payload.members,
        groupImage: "",
      });

      const group = res.data?.group;

      if (!group) {
        throw new Error("Group details not received.");
      }

      setGroups((prev) => [
        { ...group, unreadCount: Number(group.unreadCount) || 0 },
        ...prev.filter((item) => getId(item) !== getId(group)),
      ]);

      setIsGroupOpen(false);

      await selectGroup(group);
      await fetchGroups();
    } catch (err) {
      console.error("Create group:", err);

      setError(
        err.response?.data?.message || err.message || "Unable to create group.",
      );
    } finally {
      setCreatingGroup(false);
    }
  };

  // Open group information
  const openGroupInfo = async () => {
    const groupId = getId(selectedGroupRef.current);

    if (!groupId) return;

    setIsInfoOpen(true);
    setGroupInfoLoading(true);
    setError("");

    try {
      const [res] = await Promise.all([
        api.get(`/groups/${groupId}`),
        fetchUsers(),
      ]);

      const group = res.data?.group;

      if (!group) {
        throw new Error("Group details not received.");
      }

      const updatedGroup = {
        ...group,
        unreadCount: Number(selectedGroupRef.current?.unreadCount) || 0,
      };

      setSelectedGroup(updatedGroup);
      selectedGroupRef.current = updatedGroup;

      setGroups((previous) =>
        previous.map((item) => (getId(item) === groupId ? updatedGroup : item)),
      );
    } catch (err) {
      console.error("Group details:", err);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load group details.",
      );
    } finally {
      setGroupInfoLoading(false);
    }
  };

  // Add members to group
  const addGroupMembers = async ({ groupId, members }) => {
    if (!groupId || !Array.isArray(members) || !members.length) {
      return false;
    }

    try {
      setAddingMembers(true);
      setError("");

      const res = await api.post(`/groups/${groupId}/members`, { members });

      const updatedGroup = res.data?.group;

      if (!updatedGroup) {
        throw new Error("Updated group details not received.");
      }

      const groupWithUnreadCount = {
        ...updatedGroup,
        unreadCount: Number(selectedGroupRef.current?.unreadCount) || 0,
      };

      setSelectedGroup(groupWithUnreadCount);
      selectedGroupRef.current = groupWithUnreadCount;

      setGroups((previous) =>
        previous.map((item) =>
          getId(item) === groupId ? groupWithUnreadCount : item,
        ),
      );

      return true;
    } catch (err) {
      console.error("Add members:", err);

      setError(
        err.response?.data?.message || err.message || "Unable to add members.",
      );

      return false;
    } finally {
      setAddingMembers(false);
    }
  };

  // Typing indicator
  const changeMessage = (value) => {
    setNewMessage(value);

    const socket = socketRef.current || getSocket();

    if (!socket?.connected) return;

    clearTimeout(typingTimer.current);

    const group = selectedGroupRef.current;

    if (group) {
      const groupId = getId(group);

      socket.emit("group_typing_start", { groupId });

      typingTimer.current = setTimeout(() => {
        socket.emit("group_typing_stop", { groupId });
      }, 1200);

      return;
    }

    const receiverId = getId(selectedUserRef.current);

    if (!receiverId) return;

    socket.emit("typing_start", { receiverId });

    typingTimer.current = setTimeout(() => {
      socket.emit("typing_stop", { receiverId });
    }, 1200);
  };

  // Send text or image message
  const sendMessage = async (payload) => {
    const socket = socketRef.current || getSocket();

    if (!socket?.connected) {
      setError("Not connected. Please try again.");
      return false;
    }

    const targetGroup = selectedGroupRef.current;
    const targetUser = selectedUserRef.current;

    const data =
      typeof payload === "string"
        ? { text: payload.trim() }
        : {
            ...payload,
            text: payload?.text?.trim?.() || "",
          };

    const selectedFile = data.file;
    delete data.file;

    if (!data.text && !selectedFile && !data.attachment) {
      return false;
    }

    try {
      setSending(true);
      setError("");

      if (selectedFile) {
        if (!ALLOWED_IMAGE_TYPES.includes(selectedFile.type)) {
          throw new Error("Only JPG, PNG and WEBP images are allowed.");
        }

        if (selectedFile.size > MAX_IMAGE_SIZE) {
          throw new Error("Image size cannot exceed 5 MB.");
        }

        const formData = new FormData();
        formData.append("image", selectedFile);

        const uploadResponse = await api.post("/upload/image", formData);

        const uploadedImage = uploadResponse.data?.image;

        if (!uploadResponse.data?.success || !uploadedImage?.url) {
          throw new Error("Image upload failed.");
        }

        data.messageType = "image";
        data.attachment = {
          url: uploadedImage.url,
          publicId: uploadedImage.publicId,
          originalName: selectedFile.name,
          mimeType: selectedFile.type,
          size: selectedFile.size,
        };
      }

      if (!socket.connected) {
        throw new Error("Connection lost. Please try again.");
      }

      let eventName;
      let eventPayload;

      if (targetGroup) {
        const groupId = getId(targetGroup);

        eventName = "send_group_message";
        eventPayload = {
          groupId,
          ...data,
        };
      } else {
        const receiverId = getId(targetUser);

        if (!receiverId) {
          throw new Error("Please select a conversation first.");
        }

        eventName = "send_private_message";
        eventPayload = {
          receiverId,
          ...data,
        };
      }

      const result = await new Promise((resolve) => {
        let completed = false;

        const timeout = setTimeout(() => {
          if (completed) return;

          completed = true;
          resolve({
            success: false,
            message: "Message sending timed out. Please try again.",
          });
        }, 15000);

        socket.emit(eventName, eventPayload, (response) => {
          if (completed) return;

          completed = true;
          clearTimeout(timeout);
          resolve(response);
        });
      });

      if (!result?.success) {
        throw new Error(result?.message || "Unable to send message.");
      }

      setNewMessage("");

      if (targetGroup) {
        socket.emit("group_typing_stop", {
          groupId: getId(targetGroup),
        });
      } else if (targetUser) {
        socket.emit("typing_stop", {
          receiverId: getId(targetUser),
        });
      }

      clearTimeout(typingTimer.current);

      return true;
    } catch (err) {
      console.error("Send message:", err);

      setError(
        err.response?.data?.message || err.message || "Unable to send message.",
      );

      return false;
    } finally {
      setSending(false);
    }
  };

  // Load older messages
  const loadOlder = () => {
    if (!hasMoreMessages || olderLoading || !nextCursor) return;

    if (selectedGroup) {
      fetchGroupMessages(getId(selectedGroup), nextCursor, true);
      return;
    }

    if (selectedUser) {
      fetchMessages(getId(selectedUser), nextCursor, true);
    }
  };

  // Search private messages
  const searchMessages = (value) => {
    setSearchQuery(value);
    clearTimeout(searchTimer.current);

    if (selectedGroup || !selectedUser || !value.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    searchTimer.current = setTimeout(async () => {
      try {
        setIsSearching(true);

        const res = await api.get(`/messages/${getId(selectedUser)}/search`, {
          params: { query: value.trim() },
        });

        setSearchResults(res.data?.messages || []);
      } catch (err) {
        console.error("Search:", err);

        setError(err.response?.data?.message || "Search failed.");
      } finally {
        setIsSearching(false);
      }
    }, 350);
  };

  // Enable browser notifications
  const enableNotifications = async () => {
    const permission = await requestNotificationPermission();

    if (permission !== "granted") {
      setError("Notification permission was not granted.");
    } else {
      setError("");
    }
  };

  // Return to welcome screen
  const goBack = () => {
    setIsInfoOpen(false);

    setSelectedUser(null);
    selectedUserRef.current = null;

    setSelectedGroup(null);
    selectedGroupRef.current = null;

    setMessages([]);
    setNewMessage("");
    setTypingUser(null);
    setSearchQuery("");
    setSearchResults([]);
    setNextCursor(null);
    setHasMoreMessages(false);
  };

  // Logout
  const logout = () => {
    disconnectSocket();

    localStorage.removeItem("token");
    localStorage.removeItem("authToken");
    localStorage.removeItem("user");

    navigate("/login");
  };

  const activeUser = selectedGroup
    ? {
        _id: getId(selectedGroup),
        username: selectedGroup.name,
        isGroup: true,
        groupImage: selectedGroup.groupImage || "",
        members: selectedGroup.members || [],
        admin: selectedGroup.admin,
        createdBy: selectedGroup.createdBy,
      }
    : selectedUser;

  if (loading) {
    return (
      <div className="load">
        <div className="spin" />
        <p>Loading your chats...</p>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <h2>ChatApp</h2>
        </div>

        <div className="acts">
          <div className="conn">
            {socketConnected ? <FiWifi /> : <FiWifiOff />}
            <span>{socketConnected ? "Connected" : "Connecting..."}</span>
          </div>

          <button
            type="button"
            className="bell"
            onClick={enableNotifications}
            title="Enable notifications"
          >
            <FiBell />
          </button>

          <div className="who">
            <div className="ava">
              {user?.username?.charAt(0)?.toUpperCase() || "U"}
            </div>
            <span>{user?.username || "User"}</span>
          </div>

          <button type="button" className="out" onClick={logout} title="Logout">
            <FiLogOut />
            <span>Logout</span>
          </button>
        </div>
      </header>

      {error && (
        <div className="err">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}>
            ×
          </button>
        </div>
      )}

      <main className="main">
        <ChatSidebar
          conversations={conversations}
          selectedUser={selectedUser}
          currentUserId={getId(user)}
          onSelectUser={selectUser}
          onNewChat={openNewChat}
          loading={conversationsLoading}
          groups={groups}
          selectedGroup={selectedGroup}
          onSelectGroup={selectGroup}
          onCreateGroup={openGroup}
          groupsLoading={groupsLoading}
        />

        <ChatWindow
          selectedUser={activeUser}
          selectedGroup={selectedGroup}
          isGroup={Boolean(selectedGroup)}
          currentUserId={getId(user)}
          messages={messages}
          newMessage={newMessage}
          onMessageChange={changeMessage}
          onSendMessage={sendMessage}
          onBack={goBack}
          onGroupInfo={openGroupInfo}
          socketConnected={socketConnected}
          typingUser={typingUser}
          searchQuery={searchQuery}
          onSearchChange={searchMessages}
          searchResults={searchResults}
          isSearching={isSearching}
          messagesLoading={messagesLoading}
          sending={sending}
          onLoadOlderMessages={loadOlder}
          olderMessagesLoading={olderLoading}
          hasMoreMessages={hasMoreMessages}
          error={error}
        />
      </main>

      <NewChatModal
        isOpen={isNewChatOpen}
        onClose={() => setIsNewChatOpen(false)}
        users={availableUsers}
        onStartChat={startNewChat}
        loading={usersLoading}
      />

      <CreateGroupModal
        isOpen={isGroupOpen}
        onClose={() => setIsGroupOpen(false)}
        users={availableUsers}
        onCreateGroup={createGroup}
        loading={creatingGroup}
      />

      <GroupInfoModal
        isOpen={isInfoOpen}
        group={selectedGroup}
        currentUserId={getId(user)}
        users={availableUsers}
        loading={groupInfoLoading}
        usersLoading={usersLoading}
        adding={addingMembers}
        onClose={() => setIsInfoOpen(false)}
        onAddMembers={addGroupMembers}
      />
    </div>
  );
}

export default Dashboard;
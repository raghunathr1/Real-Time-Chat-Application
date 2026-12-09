import { useEffect, useLayoutEffect, useRef, useState } from "react";

import {
  FiArrowLeft,
  FiBell,
  FiMessageCircle,
  FiSearch,
  FiX,
  FiUsers,
  FiInfo,
} from "react-icons/fi";

import MessageBubble from "./MessageBubble";
import MessageInput from "./MessageInput";

import "./ChatWindow.css";

function ChatWindow({
  selectedUser,
  selectedGroup,
  isGroup = false,
  currentUserId,
  messages = [],
  newMessage,
  onMessageChange,
  onSendMessage,
  onBack,
  onGroupInfo,

  loading = false,
  messagesLoading = false,
  sending = false,
  socketConnected = false,
  error = "",

  isTyping = false,
  typingUser = null,

  searchQuery: externalQuery = "",
  onSearchChange,
  searchResults = [],
  isSearching = false,

  onLoadOlderMessages,
  hasMoreMessages = false,
  olderMessagesLoading = false,
  loadingOlderMessages = false,

  notificationPermission = "default",
  notificationsSupported = false,
  onEnableNotifications,
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [showResults, setShowResults] = useState(false);

  const boxRef = useRef(null);
  const endRef = useRef(null);
  const keepBottom = useRef(true);
  const keepScroll = useRef(false);
  const oldHeight = useRef(0);

  const groupMode = Boolean(
    isGroup || selectedGroup || selectedUser?.isGroup
  );

  const busy = loading || messagesLoading;
  const oldBusy = olderMessagesLoading || loadingOlderMessages;

  const typing = typingUser
    ? `${typingUser} is typing...`
    : isTyping
      ? "Typing..."
      : "";

  const getId = (value) => {
    if (!value) return "";
    if (typeof value === "string") return value;

    return value._id?.toString?.() || value.id?.toString?.() || "";
  };

  const getSenderId = (message) =>
    getId(message.sender || message.senderId);

  const ownMessage = (message) =>
    getSenderId(message) === currentUserId?.toString();

  useEffect(() => {
    setQuery(externalQuery || "");
  }, [externalQuery]);

  useEffect(() => {
    keepBottom.current = true;
    keepScroll.current = false;
    setSearchOpen(false);
    setShowResults(false);
    setQuery("");
  }, [selectedUser?._id, selectedGroup?._id]);

  const formatSeen = (value) => {
    const date = value ? new Date(value) : null;

    if (!date || Number.isNaN(date.getTime())) return "Offline";

    const now = new Date();

    if (date.toDateString() === now.toDateString()) {
      return `Last seen today at ${date.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      })}`;
    }

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === yesterday.toDateString()) {
      return "Last seen yesterday";
    }

    return `Last seen ${date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })}`;
  };

  const handleScroll = () => {
    const box = boxRef.current;

    if (!box) return;

    const distance =
      box.scrollHeight - box.scrollTop - box.clientHeight;

    keepBottom.current = distance < 120;
  };

  useLayoutEffect(() => {
    const box = boxRef.current;

    if (!box) return;

    if (keepScroll.current) {
      box.scrollTop += box.scrollHeight - oldHeight.current;
      keepScroll.current = false;
      return;
    }

    if (keepBottom.current) {
      endRef.current?.scrollIntoView({
        behavior: "auto",
        block: "end",
      });
    }
  }, [messages, searchResults, showResults]);

  const loadOlder = () => {
    const box = boxRef.current;

    if (!box || oldBusy) return;

    oldHeight.current = box.scrollHeight;
    keepScroll.current = true;

    onLoadOlderMessages?.();
  };

  const changeSearch = (value) => {
    setQuery(value);
    onSearchChange?.(value);
  };

  const submitSearch = async (event) => {
    event.preventDefault();

    if (!query.trim() || isSearching || groupMode) return;

    setShowResults(true);

    if (!onSearchChange) {
      await onSearchMessages?.(query.trim());
    }
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setShowResults(false);
    setQuery("");
    onSearchChange?.("");
  };

  const openSearch = () => {
    setSearchOpen(true);
    setShowResults(false);
    setQuery("");
  };

  if (!selectedUser) {
    return (
      <section className="chat-window welcome-screen">
        <div className="welcome-content">
          <FiMessageCircle size={58} />
          <h2>Welcome to ChatApp</h2>
          <p>
            Select a conversation or start a new chat
            to send messages.
          </p>
        </div>
      </section>
    );
  }

  const members =
    selectedGroup?.members ||
    selectedUser.members ||
    [];

  const admin =
    selectedGroup?.admin ||
    selectedUser.admin;

  const status = groupMode
    ? `${members.length} members${admin?.username ? ` • Admin: ${admin.username}` : ""}`
    : typing ||
      (selectedUser.isOnline
        ? "Online"
        : formatSeen(selectedUser.lastSeen || selectedUser.lastseen));

  const displayed = showResults
    ? [...searchResults].reverse()
    : messages;

  return (
    <section className="chat-window">
      <header className="ch">
        <div className="hu">
          <button
            type="button"
            className="back"
            onClick={onBack}
            aria-label="Back"
          >
            <FiArrowLeft />
          </button>

          <div className={`ava ${groupMode ? "group-ava" : ""}`}>
            {groupMode && selectedUser.groupImage ? (
              <img
                src={selectedUser.groupImage}
                alt={selectedUser.username}
              />
            ) : groupMode ? (
              <FiUsers />
            ) : (
              selectedUser.username?.charAt(0)?.toUpperCase() || "U"
            )}
          </div>

          <div className="det">
            <h3>{selectedUser.username}</h3>

            <span
              className={`status ${
                !groupMode && selectedUser.isOnline
                  ? "online"
                  : typing
                    ? "typing"
                    : ""
              }`}
            >
              {status}
            </span>
          </div>
        </div>

        <div className="ha">
          <span
            className={`dot ${socketConnected ? "on" : "off"}`}
            title={socketConnected ? "Connected" : "Disconnected"}
          />

          {groupMode && (
            <button
              type="button"
              className="act"
              onClick={onGroupInfo}
              title="Group information"
              aria-label="Group information"
            >
              <FiInfo />
            </button>
          )}

          {!groupMode && !searchOpen && (
            <button
              type="button"
              className="act"
              onClick={openSearch}
              title="Search messages"
              aria-label="Search messages"
            >
              <FiSearch />
            </button>
          )}

          {notificationsSupported && (
            <button
              type="button"
              className={`act ${
                notificationPermission === "granted" ? "enabled" : ""
              }`}
              onClick={onEnableNotifications}
              disabled={notificationPermission === "granted"}
              title="Enable notifications"
            >
              <FiBell />
            </button>
          )}
        </div>
      </header>

      {searchOpen && !groupMode && (
        <form className="sf" onSubmit={submitSearch}>
          <FiSearch />

          <input
            type="search"
            placeholder="Search messages..."
            value={query}
            onChange={(event) => changeSearch(event.target.value)}
            maxLength={100}
            autoFocus
          />

          <button
            type="submit"
            disabled={!query.trim() || isSearching}
          >
            {isSearching ? "Searching..." : "Search"}
          </button>

          <button
            type="button"
            className="close"
            onClick={closeSearch}
            aria-label="Close search"
          >
            <FiX />
          </button>
        </form>
      )}

      {showResults && (
        <div className="rh">
          <span>Search results ({searchResults.length})</span>
          <button type="button" onClick={closeSearch}>
            Back to chat
          </button>
        </div>
      )}

      <div
        className="msgs"
        ref={boxRef}
        onScroll={handleScroll}
      >
        {!showResults && hasMoreMessages && !busy && (
          <div className="older">
            <button
              type="button"
              onClick={loadOlder}
              disabled={oldBusy}
            >
              {oldBusy ? "Loading..." : "Load older messages"}
            </button>
          </div>
        )}

        {busy ? (
          <div className="load">Loading messages...</div>
        ) : showResults ? (
          isSearching ? (
            <div className="load">Searching messages...</div>
          ) : displayed.length === 0 ? (
            <div className="empty">No matching messages found.</div>
          ) : (
            displayed.map((message) => (
              <div
                className={`msg ${ownMessage(message) ? "own" : ""}`}
                key={message._id}
              >
                {groupMode && !ownMessage(message) && (
                  <span className="sender">
                    {message.sender?.username || "Member"}
                  </span>
                )}

                <MessageBubble
                  message={message}
                  isOwnMessage={ownMessage(message)}
                />
              </div>
            ))
          )
        ) : messages.length === 0 ? (
          <div className="empty">
            <FiMessageCircle size={34} />
            <p>{groupMode ? "No group messages yet" : "No messages yet"}</p>
            <span>
              {groupMode
                ? "Send a message to start the group conversation."
                : "Send a message to start chatting."}
            </span>
          </div>
        ) : (
          messages.map((message) => (
            <div
              className={`msg ${ownMessage(message) ? "own" : ""}`}
              key={message._id}
            >
              {groupMode && !ownMessage(message) && (
                <span className="sender">
                  {message.sender?.username || "Member"}
                </span>
              )}

              <MessageBubble
                message={message}
                isOwnMessage={ownMessage(message)}
              />
            </div>
          ))
        )}

        <div ref={endRef} />
      </div>

      {typing && groupMode && (
        <div className="gtyp">{typing}</div>
      )}

      {error && <div className="cwerr">{error}</div>}

      {!showResults && (
        <MessageInput
          newMessage={newMessage}
          onMessageChange={onMessageChange}
          onSendMessage={onSendMessage}
          sending={sending}
        />
      )}
    </section>
  );
}

export default ChatWindow;
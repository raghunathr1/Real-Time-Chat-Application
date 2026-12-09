import { useState } from "react";
import {
  FiMessageCircle,
  FiPlus,
  FiUsers,
} from "react-icons/fi";

import ConversationList from "./ConversationList";
import GroupList from "./GroupList";

import "./ChatSidebar.css";

function ChatSidebar({
  conversations = [],
  selectedUser,
  currentUserId,
  onSelectUser,
  onNewChat,
  loading = false,
  groups = [],
  selectedGroup,
  onSelectGroup,
  onCreateGroup,
  groupsLoading = false,
}) {
  const [tab, setTab] = useState("chats");

  return (
    <aside className="users-sidebar">
      <div className="sidebar-heading">
        <h2 className="sidebar-title">Messages</h2>

        {tab === "chats" && (
          <button
            type="button"
            className="new-chat-btn"
            onClick={onNewChat}
          >
            <FiPlus />
            <span>New Chat</span>
          </button>
        )}
      </div>

      <div className="side-tabs">
        <button
          type="button"
          className={`side-tab ${tab === "chats" ? "active" : ""}`}
          onClick={() => setTab("chats")}
        >
          <FiMessageCircle />
          <span>Chats</span>
        </button>

        <button
          type="button"
          className={`side-tab ${tab === "groups" ? "active" : ""}`}
          onClick={() => setTab("groups")}
        >
          <FiUsers />
          <span>Groups</span>
          <small>{groups.length}</small>
        </button>
      </div>

      {tab === "chats" ? (
        <div className="conversation-section">
          <h3 className="conversation-section-title">
            Recent Chats
          </h3>

          <ConversationList
            conversations={conversations}
            selectedUser={selectedUser}
            currentUserId={currentUserId}
            onSelectUser={onSelectUser}
            loading={loading}
          />
        </div>
      ) : (
        <div className="groups-view">
          <GroupList
            groups={groups}
            selectedGroup={selectedGroup}
            onSelectGroup={onSelectGroup}
            onCreateGroup={onCreateGroup}
            loading={groupsLoading}
          />
        </div>
      )}
    </aside>
  );
}

export default ChatSidebar;


import { useEffect, useState } from "react";

import {
  FiX,
  FiSearch,
  FiMessageCircle,
} from "react-icons/fi";

import AvailableUsers from "./AvailableUsers";
import "./NewChatModal.css";

function NewChatModal({
  isOpen,
  onClose,
  users = [],
  onStartChat,
  loading = false,
}) {
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    if (isOpen) {
      setSearchTerm("");
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        onClose?.();
      }
    };

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const filteredUsers = users.filter((user) =>
    user.username
      ?.toLowerCase()
      .includes(searchTerm.trim().toLowerCase())
  );

  const handleOverlayClick = (event) => {
    if (event.target === event.currentTarget) {
      onClose?.();
    }
  };

  const handleStartChat = (user) => {
    onStartChat?.(user);
    onClose?.();
  };

  return (
    <div
      className="new-chat-overlay"
      onMouseDown={handleOverlayClick}
    >
      <div
        className="new-chat-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-chat-title"
      >

        {/* Modal Header */}
        <div className="new-chat-header">
          <div>
            <h2 id="new-chat-title">
              New Conversation
            </h2>

            <p className="modal-subtitle">
              Find someone to start chatting with
            </p>
          </div>

          <button
            type="button"
            className="new-chat-close"
            onClick={onClose}
            aria-label="Close modal"
          >
            <FiX />
          </button>
        </div>

        {/* Search */}
        <div className="new-chat-search">
          <FiSearch />

          <input
            type="text"
            placeholder="Search username..."
            value={searchTerm}
            onChange={(event) =>
              setSearchTerm(event.target.value)
            }
            autoFocus
          />
        </div>

        {/* Modal Body */}
        <div className="new-chat-body">

          {loading ? (
            <div className="new-chat-empty">
              Loading users...
            </div>
          ) : filteredUsers.length > 0 ? (
            <AvailableUsers
              users={filteredUsers}
              onSelectUser={handleStartChat}
            />
          ) : (
            <div className="new-chat-empty">
              <FiMessageCircle size={25} />

              <p>
                {searchTerm
                  ? "No users found"
                  : "No available users"}
              </p>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}

export default NewChatModal;

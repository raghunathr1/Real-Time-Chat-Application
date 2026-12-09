import { useEffect, useRef, useState } from "react";

import {
  FiImage,
  FiSend,
  FiX,
} from "react-icons/fi";

import "./MessageInput.css";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ACCEPTED_FILE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

function MessageInput({
  newMessage,
  onMessageChange,
  onSendMessage,
  onTypingChange,
  sending = false,
}) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileError, setFileError] = useState("");

  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);

  const stopTyping = () => {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    if (isTypingRef.current) {
      isTypingRef.current = false;
      onTypingChange?.(false);
    }
  };

  const handleTyping = (value) => {
    if (!value.trim()) {
      stopTyping();
      return;
    }

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      onTypingChange?.(true);
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      stopTyping();
    }, 1800);
  };

  useEffect(() => {
    const textarea = textareaRef.current;

    if (!textarea) return;

    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(
      textarea.scrollHeight,
      120
    )}px`;
  }, [newMessage]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      if (isTypingRef.current) {
        onTypingChange?.(false);
      }
    };
  }, [onTypingChange]);

  const handleTextChange = (event) => {
    const value = event.target.value;

    onMessageChange(value);
    handleTyping(value);
  };

  const handleFileSelect = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setFileError("");

    if (!ACCEPTED_FILE_TYPES.includes(file.type)) {
      setFileError("Only JPG, PNG and WEBP images are allowed.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setFileError("Image size cannot exceed 5 MB.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
    stopTyping();
  };

  const removeSelectedFile = () => {
    setSelectedFile(null);
    setFileError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const text = newMessage.trim();

    if ((!text && !selectedFile) || sending) return;

    stopTyping();

    try {
      const result = await onSendMessage?.({
        text,
        file: selectedFile,
      });

      if (result === false) return;

      onMessageChange("");

      setSelectedFile(null);
      setFileError("");

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
        textareaRef.current.focus();
      }
    } catch (error) {
      console.error("Message input error:", error);
    }
  };

  const handleKeyDown = (event) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  };

  return (
    <form
      className="message-input-form"
      onSubmit={handleSubmit}
    >
      {selectedFile && (
        <div className="selected-file-preview">
          <span className="selected-file-name">
            <FiImage />
            {selectedFile.name}
          </span>

          <button
            type="button"
            onClick={removeSelectedFile}
            aria-label="Remove selected image"
            disabled={sending}
          >
            <FiX />
          </button>
        </div>
      )}

      {fileError && (
        <p className="message-input-error">
          {fileError}
        </p>
      )}

      <div className="message-input-wrapper">
        <button
          type="button"
          className="attachment-button"
          onClick={() => fileInputRef.current?.click()}
          disabled={sending}
          title="Attach image"
          aria-label="Attach image"
        >
          <FiImage size={20} />
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileSelect}
          hidden
        />

        <textarea
          ref={textareaRef}
          className="message-textarea"
          placeholder="Type a message..."
          value={newMessage}
          onChange={handleTextChange}
          onKeyDown={handleKeyDown}
          onBlur={stopTyping}
          rows={1}
          maxLength={5000}
          disabled={sending}
        />

        <button
          type="submit"
          className="send-message-button"
          disabled={
            sending ||
            (!newMessage.trim() && !selectedFile)
          }
          aria-label="Send message"
          title="Send message"
        >
          {sending ? (
            <span className="send-loading-spinner" />
          ) : (
            <FiSend size={19} />
          )}
        </button>
      </div>
    </form>
  );
}

export default MessageInput;
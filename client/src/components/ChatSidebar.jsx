import React, { useState, useRef, useEffect } from "react";
import ChatMessage from "./ChatMessage";
import TypingIndicator from "./TypingIndicator";

const ChatSidebar = ({
  messages,
  onSendMessage,
  onTyping,
  typingUsers,
  currentUser,
  isOpen,
  onToggle,
}) => {
  const [text, setText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const inputRef = useRef(null);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Handle typing indicator
  const handleTyping = (e) => {
    const value = e.target.value;
    setText(value);

    if (value.length > 0 && !isTyping) {
      setIsTyping(true);
      onTyping(true);
    } else if (value.length === 0 && isTyping) {
      setIsTyping(false);
      onTyping(false);
    }

    // Clear previous timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set timeout to stop typing indicator
    typingTimeoutRef.current = setTimeout(() => {
      if (isTyping) {
        setIsTyping(false);
        onTyping(false);
      }
    }, 2000);
  };

  // Handle send message
  const handleSend = () => {
    if (text.trim()) {
      onSendMessage(text.trim());
      setText("");
      setIsTyping(false);
      onTyping(false);
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      // Focus input after sending
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  // Handle Enter key
  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      {/* Mobile toggle button */}
      <button
        onClick={onToggle}
        className="lg:hidden fixed bottom-20 right-4 z-50 bg-blue-500 text-white p-3 rounded-full shadow-lg hover:bg-blue-600 transition"
      >
        💬
      </button>

      <div
        className={`${
          isOpen ? "block" : "hidden lg:block"
        } w-full lg:w-80 bg-white rounded-lg shadow-lg flex flex-col h-[400px] lg:h-full`}
      >
        {/* Header */}
        <div className="p-4 border-b bg-gray-50 rounded-t-lg flex justify-between items-center">
          <h3 className="font-bold text-gray-800">💬 Chat</h3>
          <span className="text-xs text-gray-500">
            {messages.length} messages
          </span>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-1">
          {messages.length === 0 ? (
            <div className="text-center text-gray-400 mt-10">
              <p className="text-4xl mb-2">💬</p>
              <p className="text-sm">No messages yet</p>
              <p className="text-xs mt-1">Start the conversation!</p>
            </div>
          ) : (
            messages.map((msg, index) => (
              <ChatMessage
                key={msg._id || index}
                message={msg}
                isOwnMessage={msg.senderId === currentUser}
              />
            ))
          )}

          {/* Typing indicator */}
          {typingUsers.length > 0 && (
            <TypingIndicator typingUsers={typingUsers} />
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Message Input */}
        <div className="p-4 border-t bg-gray-50 rounded-b-lg">
          <div className="flex space-x-2">
            <input
              ref={inputRef}
              type="text"
              value={text}
              onChange={handleTyping}
              onKeyPress={handleKeyPress}
              placeholder="Type a message..."
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition text-sm"
              maxLength="1000"
            />
            <button
              onClick={handleSend}
              disabled={!text.trim()}
              className="bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg transition font-medium text-sm"
            >
              Send
            </button>
          </div>
          <div className="text-xs text-gray-400 mt-1 text-right">
            {text.length}/1000
          </div>
        </div>
      </div>
    </>
  );
};

export default ChatSidebar;

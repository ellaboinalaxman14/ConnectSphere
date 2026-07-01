import React, { useState, useEffect, useRef } from "react";

const EditableField = ({
  value,
  onSave,
  placeholder = "Enter value...",
  type = "text",
  multiline = false,
  className = "",
  label = "",
  maxLength = 160,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [localValue, setLocalValue] = useState(value ?? "");

  const [isSaving, setIsSaving] = useState(false);
  const inputRef = useRef(null);
  const saveTimeout = useRef(null);

  useEffect(() => {
    setLocalValue(value || "");
  }, [value]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      if (!multiline) {
        inputRef.current.select();
      }
    }
  }, [isEditing]);

  // Make sure it handles undefined
  const handleChange = (e) => {
    const newValue = e.target.value || "";
    setLocalValue(newValue);
    // ... rest of code

    // Auto-save after 1.5 seconds of no typing
    saveTimeout.current = setTimeout(() => {
      handleSave(newValue);
    }, 1500);
  };

  const handleSave = (valueToSave = localValue) => {
    if (valueToSave === value) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    onSave(valueToSave)
      .then(() => {
        setIsEditing(false);
        setIsSaving(false);
      })
      .catch(() => {
        setIsSaving(false);
        setLocalValue(value);
      });
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !multiline) {
      e.preventDefault();
      handleSave();
    }
    if (e.key === "Escape") {
      setLocalValue(value);
      setIsEditing(false);
    }
  };

  const handleBlur = () => {
    handleSave();
  };

  const handleDoubleClick = () => {
    setIsEditing(true);
  };

  const charCount = localValue?.length || 0;
  const isNearLimit = charCount > maxLength * 0.8;

  return (
    <div className={`${className}`}>
      {label && (
        <label className="block text-sm font-medium text-gray-700 mb-1">
          {label}
        </label>
      )}
      <div onDoubleClick={handleDoubleClick}>
        {isEditing ? (
          <div className="relative">
            {multiline ? (
              <textarea
                ref={inputRef}
                value={localValue}
                onChange={handleChange}
                onBlur={handleBlur}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                maxLength={maxLength}
                rows={3}
                className="w-full px-3 py-2 border border-blue-400 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition resize-none"
                disabled={isSaving}
              />
            ) : (
              <input
                ref={inputRef}
                type={type}
                value={localValue}
                onChange={handleChange}
                onBlur={handleBlur}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                maxLength={maxLength}
                className="w-full px-3 py-2 border border-blue-400 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                disabled={isSaving}
              />
            )}
            {maxLength && (
              <div
                className={`text-xs mt-1 text-right ${isNearLimit ? "text-orange-500" : "text-gray-400"}`}
              >
                {charCount}/{maxLength}
              </div>
            )}
            {isSaving && (
              <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                <svg
                  className="animate-spin h-5 w-5 text-blue-500"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                    fill="none"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
              </div>
            )}
          </div>
        ) : (
          <div
            className={`px-3 py-2 rounded-lg border border-transparent hover:border-gray-300 cursor-text transition ${!localValue ? "text-gray-400" : ""}`}
          >
            {localValue || placeholder}
            <span className="text-xs text-gray-400 ml-2 opacity-0 hover:opacity-100 transition">
              ✏️
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default EditableField;

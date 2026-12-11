import { useId, useState } from "react";

const MAX_SUGGESTIONS = 5;

type SuggestInputProps = {
  id: string;
  name: string;
  value: string;
  suggestions: string[];
  onChange: (value: string) => void;
};

export function SuggestInput({ id, name, value, suggestions, onChange }: SuggestInputProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const query = value.trim().toLowerCase();
  const matches = suggestions
    .filter((suggestion) => {
      const normalized = suggestion.toLowerCase();
      return normalized !== query && normalized.includes(query);
    })
    .slice(0, MAX_SUGGESTIONS);
  const expanded = open && matches.length > 0;

  const select = (suggestion: string) => {
    onChange(suggestion);
    setOpen(false);
    setActiveIndex(-1);
  };

  return (
    <div className="suggest-input">
      <input
        id={id}
        name={name}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={
          expanded && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined
        }
        value={value}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
          setActiveIndex(-1);
        }}
        onKeyDown={(event) => {
          if (!expanded) return;
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setActiveIndex((index) => (index + 1) % matches.length);
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActiveIndex((index) => (index <= 0 ? matches.length - 1 : index - 1));
          } else if (event.key === "Enter" && activeIndex >= 0) {
            event.preventDefault();
            select(matches[activeIndex]);
          } else if (event.key === "Escape") {
            // Close only the suggestions, not the surrounding dialog.
            event.stopPropagation();
            setOpen(false);
          }
        }}
      />
      {expanded && (
        <ul id={listId} className="suggest-input__list" role="listbox">
          {matches.map((suggestion, index) => (
            <li
              key={suggestion}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              className={`suggest-input__option ${index === activeIndex ? "suggest-input__option--active" : ""}`}
              // Keep focus on the input so blur does not close the list before the click.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => select(suggestion)}
            >
              {suggestion}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

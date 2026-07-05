import { useState, useRef, useEffect } from 'react';

interface Props {
  onGenerate: (prompt: string) => Promise<void>;
  disabled: boolean;
}

export default function CreateGame({ onGenerate, disabled }: Props) {
  const [prompt, setPrompt] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed) return;
    await onGenerate(trimmed);
    setPrompt('');
  };

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <form className="create-bar" onSubmit={handleSubmit}>
      <input
        ref={inputRef}
        type="text"
        value={prompt}
        onChange={e => setPrompt(e.target.value)}
        placeholder="Type a game idea... (e.g. 'fidget spinner', 'space shooter')"
        maxLength={100}
        disabled={disabled}
      />
      <button type="submit" disabled={disabled || !prompt.trim()}>
        {disabled ? 'Generating...' : 'Generate'}
      </button>
    </form>
  );
}

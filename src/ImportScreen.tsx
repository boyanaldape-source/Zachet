import { useState } from 'react';
import { importFile, parseText, type Draft } from './importer';

type Props = {
  onPreview: (draft: Draft) => void;
  onCancel: () => void;
};

export default function ImportScreen({ onPreview, onCancel }: Props) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function open(file?: File) {
    setError('');
    setBusy(true);
    try {
      const draft = file ? await importFile(file) : parseText(text);
      onPreview(draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось прочитать тест.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <button onClick={onCancel}>← Назад</button>
      <h1>Импорт тестов</h1>
      <label>
        Файл TXT, MD, DOCX, PDF или JSON
        <input type="file" accept=".txt,.md,.docx,.pdf,.json" disabled={busy}
          onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void open(file);
          }}
        />
      </label>
      <label>
        Или вставь текст теста
        <textarea value={text} onChange={event => setText(event.target.value)} />
      </label>
      <button disabled={busy || !text.trim()} onClick={() => void open()}>
        Предпросмотр
      </button>
      {error && <p role="alert">{error}</p>}
    </main>
  );
}

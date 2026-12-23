import { useState } from 'react';
import {
  endOfToday, readProgress,
  type Data, type Deck, type Mode, type Settings
} from './domain';

type Props = {
  data: Data;
  onStart: (decks: Deck[], mode: Mode, count?: number) => void;
  onImport: () => void;
  onExport: () => void;
  onSetting: (key: keyof Settings, checked: boolean) => void;
};

function DeckPanel({ deck, data, onStart }: Pick<Props, 'data' | 'onStart'> & { deck: Deck }) {
  const [search, setSearch] = useState('');
  const [count, setCount] = useState('20');
  const query = search.trim().toLowerCase();
  const total = deck.questions.length;
  const progress = deck.questions.map(q => readProgress(data, q.id));
  const mastered = progress.filter(p => p.box >= 2).length;
  const due = progress.filter(p => p.due < endOfToday(Date.now())).length;

  return (
    <section className="panel">
      <h2>{deck.title}</h2>
      <p className="muted">
        Вопросов: {total} · Усвоено: {total ? Math.round(mastered * 100 / total) : 0}%
        {' · '}К повторению сегодня: {due}
      </p>
      <button className="primary" onClick={() => onStart([deck], 'learn')}>Обучение</button>
      <button onClick={() => onStart([deck], 'review')}>Умное повторение</button>
      <button onClick={() => onStart([deck], 'mistakes')}>Работа над ошибками</button>
      <button onClick={() => onStart([deck], 'favorites')}>Избранное</button>
      <label>
        Вопросов на экзамене
        <select value={count} onChange={e => setCount(e.target.value)}>
          <option value="20">20</option>
          <option value="40">40</option>
          <option value="all">Все</option>
        </select>
      </label>
      <button onClick={() => onStart([deck], 'exam', count === 'all' ? undefined : Number(count))}>
        Начать экзамен
      </button>
      <label>
        Поиск по вопросам
        <input type="search" value={search} onChange={e => setSearch(e.target.value)} />
      </label>
      {query && (() => {
        const found = deck.questions.filter(q => q.text.toLowerCase().includes(query));
        return found.length
          ? <ul className="stack">{found.map(q => <li key={q.id}>{q.text}</li>)}</ul>
          : <p className="muted">Ничего не найдено.</p>;
      })()}
    </section>
  );
}

export default function Home({ data, onStart, onImport, onExport, onSetting }: Props) {
  const mistakes = data.decks.flatMap(deck => deck.questions)
    .filter(q => readProgress(data, q.id).inMistakes).length;

  return (
    <main className="shell">
      <h1>Зачёт</h1>
      <button className="primary" onClick={onImport}>Импортировать тест</button>
      <button disabled={!mistakes} onClick={() => onStart(data.decks, 'mistakes')}>
        Работа над ошибками · {mistakes}
      </button>
      {data.decks.map(deck => (
        <DeckPanel key={deck.id} deck={deck} data={data} onStart={onStart} />
      ))}
      <details className="panel">
        <summary>Настройки</summary>
        <label className="check">
          <input type="checkbox" checked={data.settings.shuffleQuestions}
            onChange={e => onSetting('shuffleQuestions', e.target.checked)} />
          Перемешивать вопросы
        </label>
        <label className="check">
          <input type="checkbox" checked={data.settings.shuffleOptions}
            onChange={e => onSetting('shuffleOptions', e.target.checked)} />
          Перемешивать варианты ответа
        </label>
        <button onClick={onExport}>Скачать резервную копию JSON</button>
      </details>
    </main>
  );
}

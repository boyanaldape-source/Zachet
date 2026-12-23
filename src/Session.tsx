import { matches, type Mode, type Question } from './domain';

type Props = {
  questions: Question[];
  mode: Mode;
  index: number;
  selected: string[];
  revealed: boolean;
  examAnswers: Record<string, string[]>;
  examDone: boolean;
  remaining: number;
  favorite: boolean;
  onSelect: (optionId: string) => void;
  onCheck: (unsure: boolean) => void;
  onNext: () => void;
  onFavorite: () => void;
  onExit: () => void;
};

const modeNames: Record<Mode, string> = {
  learn: 'Обучение',
  review: 'Умное повторение',
  mistakes: 'Работа над ошибками',
  exam: 'Экзамен',
  favorites: 'Избранное'
};

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

export default function Session({
  questions,
  mode,
  index,
  selected,
  revealed,
  examAnswers,
  examDone,
  remaining,
  favorite,
  onSelect,
  onCheck,
  onNext,
  onFavorite,
  onExit
}: Props) {
  const isExam = mode === 'exam';

  if (isExam && examDone) {
    const score = questions.filter(question =>
      matches(question, examAnswers[question.id] ?? [])
    ).length;

    return (
      <main className="shell">
        <button className="quiet" onClick={onExit}>← К наборам</button>
        <h1>Результат экзамена</h1>
        <section className="panel">
          <p>Верных ответов: {score} из {questions.length}</p>
        </section>

        <h2>Разбор ответов</h2>
        {questions.map((question, questionIndex) => {
          const answer = examAnswers[question.id] ?? [];
          const correct = matches(question, answer);

          return (
            <section className="panel" key={question.id}>
              <h3>{questionIndex + 1}. {question.text}</h3>
              <p className={correct ? 'muted' : 'error'}>
                {correct ? 'Верно' : 'Неверно или нет ответа'}
              </p>
              {question.options.map(option => (
                <p key={option.id}>
                  {question.correct.includes(option.id) ? '✓ ' : ''}
                  {option.text}
                  {answer.includes(option.id) && !question.correct.includes(option.id)
                    ? ' — ваш выбор'
                    : ''}
                </p>
              ))}
              {question.explanation && (
                <p className="muted">{question.explanation}</p>
              )}
            </section>
          );
        })}
      </main>
    );
  }

  const question = questions[index];
  if (!question) {
    return (
      <main className="shell">
        <p>В этой тренировке пока нет вопросов.</p>
        <button onClick={onExit}>Вернуться к наборам</button>
      </main>
    );
  }

  const multiple = question.correct.length > 1;

  return (
    <main className="shell session">
      <header className="top">
        <div>
          <button className="quiet" onClick={onExit}>← Выйти</button>
          <p className="muted">
            {modeNames[mode]} · Вопрос {index + 1} из {questions.length}
          </p>
        </div>
        {isExam && <div className="timer">{formatTime(remaining)}</div>}
      </header>

      <section className="question-stage">
        <h1>{question.text}</h1>
        {multiple && <p className="muted">Выберите все подходящие варианты.</p>}

        <div className="answers">
          {question.options.map(option => {
            const isSelected = selected.includes(option.id);
            const isCorrect = question.correct.includes(option.id);
            const stateClass = revealed
              ? isCorrect ? ' right' : isSelected ? ' wrong' : ''
              : isSelected ? ' selected' : '';

            return (
              <label className={`answer${stateClass}`} key={option.id}>
                <input
                  type={multiple ? 'checkbox' : 'radio'}
                  name={`question-${question.id}`}
                  checked={isSelected}
                  disabled={revealed}
                  onChange={() => onSelect(option.id)}
                />
                <span>{option.text}</span>
              </label>
            );
          })}
        </div>

        {revealed && (
          <section className="panel" aria-live="polite">
            <strong>{matches(question, selected) ? 'Верно!' : 'Пока не так'}</strong>
            {question.explanation && <p>{question.explanation}</p>}
            <button onClick={onFavorite}>
              {favorite ? 'Убрать из избранного' : 'Запомнить / в избранное'}
            </button>
          </section>
        )}

        <div className="stack actions">
          {isExam ? (
            <button className="primary" onClick={() => onCheck(false)}>
              {index + 1 === questions.length ? 'Завершить экзамен' : 'Дальше'}
            </button>
          ) : revealed ? (
            <button className="primary" onClick={onNext}>Следующий вопрос</button>
          ) : (
            <>
              <button
                className="primary"
                disabled={!selected.length}
                onClick={() => onCheck(false)}
              >
                Проверить ответ
              </button>
              <button
                disabled={!selected.length}
                onClick={() => onCheck(true)}
              >
                Ответить, но отметить «Неуверенно»
              </button>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

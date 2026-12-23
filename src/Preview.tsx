import {
  newOption,
  newQuestion,
  type Question
} from './domain';
import type { Draft } from './importer';

type Props = {
  draft: Draft;
  onChange: (draft: Draft) => void;
  onSave: () => void;
  onCancel: () => void;
};

export default function Preview({ draft, onChange, onSave, onCancel }: Props) {
  function updateDeck(deckId: string, change: (title: string) => string) {
    onChange({
      ...draft,
      data: {
        ...draft.data,
        decks: draft.data.decks.map(deck =>
          deck.id === deckId ? { ...deck, title: change(deck.title) } : deck
        )
      }
    });
  }

  function updateQuestion(
    deckId: string,
    questionId: string,
    change: (question: Question) => Question
  ) {
    onChange({
      ...draft,
      data: {
        ...draft.data,
        decks: draft.data.decks.map(deck => ({
          ...deck,
          questions: deck.questions.map(question =>
            deck.id === deckId && question.id === questionId
              ? change(question)
              : question
          )
        }))
      }
    });
  }

  return (
    <main className="shell">
      <button className="quiet" onClick={onCancel}>← Назад</button>
      <h1>Проверь импорт</h1>

      {draft.warnings.length > 0 && (
        <section className="panel" role="status">
          <strong>Перед сохранением проверьте:</strong>
          <ul>
            {draft.warnings.map((warning, index) => (
              <li key={`${index}-${warning}`}>{warning}</li>
            ))}
          </ul>
        </section>
      )}

      {draft.data.decks.map(deck => (
        <section className="stack" key={deck.id}>
          <label>
            Название набора
            <input
              value={deck.title}
              onChange={event =>
                updateDeck(deck.id, () => event.target.value)
              }
            />
          </label>

          {deck.questions.map((question, index) => (
            <fieldset className="question-edit stack" key={question.id}>
              <legend>Вопрос {index + 1}</legend>

              <label>
                Текст вопроса
                <textarea
                  rows={3}
                  value={question.text}
                  onChange={event =>
                    updateQuestion(deck.id, question.id, current => ({
                      ...current,
                      text: event.target.value
                    }))
                  }
                />
              </label>

              <p className="muted">
                Отметьте все правильные варианты.
              </p>

              {question.options.map((option, optionIndex) => (
                <div className="edit-option" key={option.id}>
                  <input
                    type="checkbox"
                    aria-label={`Вариант ${optionIndex + 1} правильный`}
                    checked={question.correct.includes(option.id)}
                    onChange={() =>
                      updateQuestion(deck.id, question.id, current => ({
                        ...current,
                        correct: current.correct.includes(option.id)
                          ? current.correct.filter(id => id !== option.id)
                          : [...current.correct, option.id]
                      }))
                    }
                  />
                  <input
                    aria-label={`Текст варианта ${optionIndex + 1}`}
                    value={option.text}
                    onChange={event =>
                      updateQuestion(deck.id, question.id, current => ({
                        ...current,
                        options: current.options.map(item =>
                          item.id === option.id
                            ? { ...item, text: event.target.value }
                            : item
                        )
                      }))
                    }
                  />
                  <button
                    type="button"
                    aria-label={`Удалить вариант ${optionIndex + 1}`}
                    onClick={() =>
                      updateQuestion(deck.id, question.id, current => ({
                        ...current,
                        options: current.options.filter(item => item.id !== option.id),
                        correct: current.correct.filter(id => id !== option.id)
                      }))
                    }
                  >
                    Удалить
                  </button>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  updateQuestion(deck.id, question.id, current => ({
                    ...current,
                    options: [...current.options, newOption()]
                  }))
                }
              >
                Добавить вариант
              </button>

              <label>
                Пояснение — необязательно
                <textarea
                  rows={2}
                  value={question.explanation}
                  onChange={event =>
                    updateQuestion(deck.id, question.id, current => ({
                      ...current,
                      explanation: event.target.value
                    }))
                  }
                />
              </label>

              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...draft,
                    data: {
                      ...draft.data,
                      decks: draft.data.decks.map(item =>
                        item.id === deck.id
                          ? {
                              ...item,
                              questions: item.questions.filter(
                                q => q.id !== question.id
                              )
                            }
                          : item
                      )
                    }
                  })
                }
              >
                Удалить вопрос
              </button>
            </fieldset>
          ))}

          <button
            type="button"
            onClick={() =>
              onChange({
                ...draft,
                data: {
                  ...draft.data,
                  decks: draft.data.decks.map(item =>
                    item.id === deck.id
                      ? {
                          ...item,
                          questions: [
                            ...item.questions,
                            {
                              ...newQuestion(),
                              options: [newOption(), newOption()]
                            }
                          ]
                        }
                      : item
                  )
                }
              })
            }
          >
            Добавить вопрос
          </button>
        </section>
      ))}

      <button className="primary" onClick={onSave}>
        Сохранить набор
      </button>
    </main>
  );
}

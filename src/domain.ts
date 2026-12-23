import { z } from 'zod';

const id = z.string().min(1);

const optionSchema = z.object({
  id,
  text: z.string()
});

const questionSchema = z.object({
  id,
  text: z.string(),
  options: z.array(optionSchema),
  correct: z.array(id),
  explanation: z.string()
});

const deckSchema = z.object({
  id,
  title: z.string(),
  questions: z.array(questionSchema)
});

const progressSchema = z.object({
  box: z.number().int().min(0).max(5),
  due: z.number().finite().nonnegative(),
  inMistakes: z.boolean(),
  streak: z.number().int().min(0).max(2),
  favorite: z.boolean()
});

export const backupSchema = z.object({
  version: z.literal(1),
  decks: z.array(deckSchema),
  progress: z.record(progressSchema),
  settings: z.object({
    shuffleQuestions: z.boolean(),
    shuffleOptions: z.boolean()
  })
}).superRefine((data, ctx) => {
  const seen = new Set<string>();

  const add = (key: string) => {
    if (seen.has(key)) {
      ctx.addIssue({ code: 'custom', message: 'Повторяющийся идентификатор' });
    }
    seen.add(key);
  };

  for (const deck of data.decks) {
    add(deck.id);

    for (const question of deck.questions) {
      add(question.id);

      for (const option of question.options) {
        add(option.id);
      }

      if (
        new Set(question.correct).size !== question.correct.length ||
        question.correct.some(key => !question.options.some(option => option.id === key))
      ) {
        ctx.addIssue({
          code: 'custom',
          message: 'Некорректная ссылка на верный вариант'
        });
      }
    }
  }
});

export type Data = z.infer<typeof backupSchema>;
export type Deck = z.infer<typeof deckSchema>;
export type Question = z.infer<typeof questionSchema>;
export type Progress = z.infer<typeof progressSchema>;
export type Settings = Data['settings'];
export type Mode = 'learn' | 'review' | 'mistakes' | 'exam' | 'favorites';

export const uid = () => crypto.randomUUID();

export const emptyProgress = (): Progress => ({
  box: 0,
  due: 0,
  inMistakes: false,
  streak: 0,
  favorite: false
});

export const readProgress = (data: Data, key: string): Progress =>
  Object.hasOwn(data.progress, key) ? data.progress[key] : emptyProgress();

export const newOption = (text = '') => ({
  id: uid(),
  text
});

export const newQuestion = (text = ''): Question => ({
  id: uid(),
  text,
  options: [],
  correct: [],
  explanation: ''
});

export const newDeck = (title = ''): Deck => ({
  id: uid(),
  title,
  questions: []
});

export function validQuestion(question: Question) {
  return !!question.text.trim() &&
    question.options.length >= 2 &&
    question.options.every(option => !!option.text.trim()) &&
    question.correct.length > 0 &&
    new Set(question.correct).size === question.correct.length &&
    question.correct.every(key => question.options.some(option => option.id === key));
}

export const validDeck = (deck: Deck) =>
  !!deck.title.trim() &&
  deck.questions.length > 0 &&
  deck.questions.every(validQuestion);

export function matches(question: Question, chosen: string[]) {
  return question.correct.length === chosen.length &&
    new Set(chosen).size === chosen.length &&
    question.correct.every(key => chosen.includes(key));
}

const minute = 60_000;
const day = 1_440 * minute;

export function grade(
  progress: Progress,
  correct: boolean,
  unsure: boolean,
  now: number
): Progress {
  if (!correct) {
    return {
      ...progress,
      box: 0,
      due: now + 15 * minute,
      inMistakes: true,
      streak: 0
    };
  }

  const streak = Math.min(2, progress.streak + 1);
  const box = unsure ? 0 : Math.min(5, progress.box + 1);
  const delay = unsure
    ? 60 * minute
    : [0, 1, 3, 7, 14, 30][box] * day;

  return {
    ...progress,
    box,
    due: now + delay,
    streak,
    inMistakes: progress.inMistakes && streak < 2
  };
}

export function shuffled<T>(items: T[]): T[] {
  const copy = [...items];

  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
}

export function endOfToday(now: number) {
  const end = new Date(now);
  end.setHours(24, 0, 0, 0);
  return end.getTime();
}

export function pickQuestions(
  data: Data,
  decks: Deck[],
  mode: Mode,
  now: number,
  count?: number
) {
  let questions = decks.flatMap(deck => deck.questions).filter(question => {
    const progress = readProgress(data, question.id);

    if (mode === 'review') return progress.due <= now;
    if (mode === 'mistakes') return progress.inMistakes;
    if (mode === 'favorites') return progress.favorite;

    return true;
  });

  if (data.settings.shuffleQuestions) {
    questions = shuffled(questions);
  }

  if (count !== undefined) {
    questions = questions.slice(0, count);
  }

  return questions.map(question => ({
    ...question,
    options: data.settings.shuffleOptions
      ? shuffled(question.options)
      : [...question.options]
  }));
}

export function makeDemo(): Data {
  const deck = newDeck('Демо · основы информатики');

  const add = (
    text: string,
    labels: string[],
    correct: number[],
    explanation: string
  ) => {
    const options = labels.map(newOption);

    deck.questions.push({
      id: uid(),
      text,
      options,
      correct: correct.map(index => options[index].id),
      explanation
    });
  };

  add(
    'Что хранит IndexedDB?',
    ['Структурированные данные на устройстве', 'Только cookies', 'Только CSS'],
    [0],
    'IndexedDB — хранилище браузера для структурированных данных, в том числе объектов и файлов.'
  );

  add(
    'Какие из перечисленных значений являются примитивами в JavaScript?',
    ['Строка', 'Массив', 'Число', 'Обычный объект'],
    [0, 2],
    'Строки и числа — примитивы. Массивы и обычные объекты — нет.'
  );

  add(
    'Какой статус HTTP означает «Не найдено»?',
    ['200', '301', '404', '503'],
    [2],
    '404 означает, что запрошенный ресурс не найден.'
  );

  add(
    'Какие операции обычно не изменяют исходный массив JavaScript?',
    ['map', 'push', 'filter', 'sort'],
    [0, 2],
    'map и filter возвращают новый массив. push и sort изменяют исходный.'
  );

  add(
    'Что позволяет приложению открыться без подключения после подготовки кэша?',
    ['Service worker и кэш ресурсов', 'Только файл manifest', 'Только тёмная тема'],
    [0],
    'Манифест описывает установку. За выдачу закэшированных ресурсов отвечает service worker.'
  );

  add(
    'Какие действия помогают подготовиться к тесту?',
    [
      'Проверять себя без подсказок',
      'Разбирать ошибки',
      'Возвращаться к материалу через интервалы',
      'Всё перечисленное выше'
    ],
    [3],
    'Для вопроса с вариантом «Всё перечисленное выше» можно отключить перемешивание ответов.'
  );

  return {
    version: 1,
    decks: [deck],
    progress: {},
    settings: {
      shuffleQuestions: true,
      shuffleOptions: false
    }
  };
}

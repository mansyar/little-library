import type { NarrationSentence } from '../book/index.ts';
import type { AudioControllerSnapshot, PlaybackState } from './audio.ts';

/** Shared narration control props passed from App into reader views. */
export interface NarrationControlsView {
  readonly available: boolean;
  readonly snapshot: AudioControllerSnapshot;
  readonly onListen: () => void;
  readonly onReplay: () => void;
  readonly onToggleSound: () => void;
}

/** A single displayed copy token with optional read-along highlight state. */
export interface ReadAlongToken {
  readonly index: number;
  readonly kind: 'word' | 'space';
  readonly text: string;
  readonly highlighted: boolean;
}

/** Primary listen/pause/resume action resolved from the playback state. */
export type NarrationPrimaryAction = 'listen' | 'pause' | 'resume';

export const IDLE_AUDIO_SNAPSHOT: AudioControllerSnapshot = {
  state: 'idle',
  unlocked: false,
  muted: false,
  activePageId: null,
  currentSentenceId: null,
  currentWordIndex: -1,
  errorCode: null,
};

function noop(): void {}

export const UNAVAILABLE_NARRATION_CONTROLS: NarrationControlsView = {
  available: false,
  snapshot: IDLE_AUDIO_SNAPSHOT,
  onListen: noop,
  onReplay: noop,
  onToggleSound: noop,
};

const WHITESPACE_ONLY = /^\s+$/u;
const TOKEN_SPLIT = /(\s+)/u;

/**
 * Resolves the primary control action: playing/loading pauses, paused resumes,
 * and idle/ended/error starts the page from the Listen action.
 */
export function resolveNarrationPrimaryAction(state: PlaybackState): NarrationPrimaryAction {
  if (state === 'playing' || state === 'loading') {
    return 'pause';
  }
  if (state === 'paused') {
    return 'resume';
  }
  return 'listen';
}

interface WordTokenPosition {
  readonly wordIndex: number;
  readonly tokenIndex: number;
}

function alignWordsWithTokens(
  tokens: readonly ReadAlongToken[],
  sentences: readonly NarrationSentence[],
): WordTokenPosition[] | null {
  const wordPositions: WordTokenPosition[] = [];
  for (const token of tokens) {
    if (token.kind === 'word') {
      wordPositions.push({ wordIndex: wordPositions.length, tokenIndex: token.index });
    }
  }

  const expectedWords = sentences.flatMap((sentence) => sentence.words.map((word) => word.text));
  if (expectedWords.length !== wordPositions.length) {
    return null;
  }

  for (let index = 0; index < expectedWords.length; index += 1) {
    const position = wordPositions[index];
    if (position === undefined || tokens[position.tokenIndex]?.text !== expectedWords[index]) {
      return null;
    }
  }

  return wordPositions;
}

/**
 * Splits displayed read-aloud copy into stable word/space tokens and highlights
 * the current narrated word. The displayed text is never rewritten; highlighting
 * only applies when the narration words align exactly with the visible words.
 */
export function buildReadAlongTokens(
  text: string,
  sentences: readonly NarrationSentence[],
  currentSentenceId: string | null,
  currentWordIndex: number,
): ReadAlongToken[] {
  const parts = text.split(TOKEN_SPLIT).filter((part) => part.length > 0);
  const tokens: ReadAlongToken[] = parts.map((part, index) => ({
    index,
    kind: WHITESPACE_ONLY.test(part) ? 'space' : 'word',
    text: part,
    highlighted: false,
  }));

  if (
    sentences.length === 0 ||
    currentSentenceId === null ||
    !Number.isInteger(currentWordIndex) ||
    currentWordIndex < 0
  ) {
    return tokens;
  }

  const sentenceIndex = sentences.findIndex((sentence) => sentence.id === currentSentenceId);
  const activeSentence = sentences[sentenceIndex];
  if (activeSentence === undefined || currentWordIndex >= activeSentence.words.length) {
    return tokens;
  }

  const wordPositions = alignWordsWithTokens(tokens, sentences);
  if (wordPositions === null) {
    return tokens;
  }

  let globalWordIndex = currentWordIndex;
  for (let index = 0; index < sentenceIndex; index += 1) {
    globalWordIndex += sentences[index]?.words.length ?? 0;
  }

  const position = wordPositions[globalWordIndex];
  const highlightedToken = position === undefined ? undefined : tokens[position.tokenIndex];
  if (highlightedToken === undefined) {
    return tokens;
  }

  return tokens.map((token) =>
    token.index === highlightedToken.index ? { ...token, highlighted: true } : token,
  );
}

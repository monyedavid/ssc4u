import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { ArticleForEditor } from '../../types/article';
import * as R from 'ramda';
import { GenericErrors } from '../../types/error';
import { LOCK_STATUS, LOCK_MESSAGES, LockStatusT } from '../../constants';

// renamed for convenience
type LockStatus = LockStatusT;

/**
 * Type guard to check if a field name is a string field of ArticleForEditor.
 * Used to safely narrow types in the updateField reducer.
 */
function isArticleStringField(
  name: string
): name is 'title' | 'description' | 'body' {
  return ['title', 'description', 'body'].includes(name);
}

/**
 * Determines the UI state (disabled status and message) based on lock status.
 * Centralizes lock state logic to keep the reducer clean.
 */
function getLockUIState(status: LockStatus, userName?: string): {
  disabled: boolean;
  message: string;
} {
  switch (status) {
    case LOCK_STATUS.GRANTED:
    case LOCK_STATUS.RELEASED:
      return { disabled: false, message: '' };
    case LOCK_STATUS.CONFLICT:
      return {
        disabled: true,
        message: userName
          ? `${userName} is currently working on this.`
          : LOCK_MESSAGES.CONFLICT_DEFAULT,
      };
    case LOCK_STATUS.LOST:
      return { disabled: true, message: LOCK_MESSAGES.LOCK_LOST };
    default:
      return { disabled: false, message: '' };
  }
}

export interface EditorState {
  article: ArticleForEditor;
  tag: string;
  submitting: boolean;
  errors: GenericErrors;
  loading: boolean;
  originalArticle: string | null;
  coAuthors: { id: number; username: string }[];
  lockStatus: LockStatus | null
  lockDisabled: boolean;
  lockMessage: string;
  lockInfo: {
    authorId?: number;
    userId?: number;
    userName?: string;
    version?: number;
    leaseMsRemaining?: number;
    reason?: string;
  } | null;
  offline: boolean;
  offlineMessage: string;
}

const initialState: EditorState = {
  article: { title: '', body: '', tagList: [], description: '' },
  tag: '',
  submitting: false,
  errors: {},
  loading: true,
  originalArticle: null,
  coAuthors: [],
  lockStatus: null,
  lockDisabled: false,
  lockMessage: '',
  lockInfo: null,
  offline: false,
  offlineMessage: '',
};

const slice = createSlice({
  name: 'editor',
  initialState,
  reducers: {
    initializeEditor: () => initialState,
    updateField: (
      state,
      {
        payload: { name, value },
      }: PayloadAction<{
        name: keyof EditorState['article'] | 'tag' | 'coAuthorIds';
        value: string | number[];
      }>,
    ) => {
      if (name === 'tag') {
        state.tag = value as string;
        return;
      }

      if (name === 'coAuthorIds') {
        state.article.coAuthorIds = value as number[];
        return;
      }

      if (name !== 'tagList' && isArticleStringField(name)) {
        state.article[name] = value as string;
      }
    },
    updateErrors: (state, { payload: errors }: PayloadAction<GenericErrors>) => {
      state.errors = errors;
      state.submitting = false;
    },
    startSubmitting: (state) => {
      state.submitting = true;
    },
    addTag: (state) => {
      const trimmedTag = state.tag.trim();
      if (trimmedTag.length > 0 && !state.article.tagList.includes(trimmedTag)) {
        state.article.tagList.push(trimmedTag);
        state.tag = '';
      }
    },
    removeTag: (state, { payload: index }: PayloadAction<number>) => {
      state.article.tagList = R.remove(index, 1, state.article.tagList);
    },
    loadArticle: (state, { payload: article }: PayloadAction<ArticleForEditor>) => {
      state.article = article;
      state.originalArticle = computeHash(article);
      state.loading = false;
    },
    setCoAuthors: (state, { payload }: PayloadAction<{ id: number; username: string }[]>) => {
      state.coAuthors = payload;
    },
    setLockState: (
      state,
      {
        payload,
      }: PayloadAction<{
        status: LockStatus;
        slug: string;
        authorId?: number;
        userId?: number;
        userName?: string;
        version?: number;
        leaseMsRemaining?: number;
        reason?: string;
      }>,
    ) => {
      state.lockStatus = payload.status;
      state.lockInfo = {
        authorId: payload.authorId,
        userId: payload.userId,
        userName: payload.userName,
        version: payload.version,
        leaseMsRemaining: payload.leaseMsRemaining,
        reason: payload.reason,
      };

      const uiState = getLockUIState(payload.status, payload.userName);
      state.lockDisabled = uiState.disabled;
      state.lockMessage = uiState.message;
    },
    setOffline: (state, { payload }: PayloadAction<boolean>) => {
      state.offline = payload;
      state.offlineMessage = payload ? LOCK_MESSAGES.OFFLINE : '';
    },
  },
});

/**
 * Creates a deterministic hash of an article for change detection.
 *
 * Uses a simple bit-shift hash algorithm to avoid storing the entire
 * article in Redux state for comparison purposes. This is sufficient
 * for detecting user edits in the editor.
 *
 * @param article - Article data to hash (can be null/undefined during initialization)
 * @returns Hash string representation, or empty string if article is null/undefined
 */
export function computeHash(article: ArticleForEditor | null | undefined): string {
  if (!article) return '';

  const normalized = [
    article.title ?? '',
    article.description ?? '',
    article.body ?? '',
    (article.tagList ?? []).join(','),
    (article.coAuthorIds ?? []).join(','),
  ].join('|');

  let hash = 0;
  for (let index = 0; index < normalized.length; index += 1) {
    hash = (hash << 5) - hash + normalized.charCodeAt(index);
    hash |= 0; // Convert to 32-bit integer
  }

  return hash.toString();
}



export const { initializeEditor, updateField, startSubmitting, addTag, removeTag, updateErrors, loadArticle, setCoAuthors, setLockState, setOffline } =
  slice.actions;

export default slice.reducer;

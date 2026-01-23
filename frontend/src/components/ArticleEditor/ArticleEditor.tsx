import React, { useMemo } from 'react';
import { useStore, useDispatch } from '../../state/storeHooks';
import { buildGenericFormField } from '../../types/genericFormField';
import { ContainerPage } from '../ContainerPage/ContainerPage';
import { GenericForm } from '../GenericForm/GenericForm';
import { LockStatusBanner } from './components/LockStatusBanner';
import { addTag, EditorState, removeTag, updateField, computeHash } from './ArticleEditor.slice';

// Transforms editor state into the shape expected by GenericForm.
function buildFormObject(
  article: EditorState['article'],
  tag: string
): Record<string, string | number[] | null> {
  return {
    ...article,
    tag
  } as unknown as Record<string, string | number[] | null>;
}

export function ArticleEditor({ onSubmit, onForceUnlock }: { onSubmit: (ev: React.FormEvent) => void, onForceUnlock?: () => void; }) {
  const { article, submitting, tag, errors, coAuthors, originalArticle, lockDisabled, lockMessage, } = useStore(({ editor }) => editor);
  const formObject = useMemo(() => buildFormObject(article, tag), [article, tag]);

  const dispatch = useDispatch();

  function onUpdateField(name: string, value: string | number[]): void {
    dispatch(updateField({ name: name as keyof EditorState['article'], value: value as string }));
  }

  function onAddTag() {
    dispatch(addTag());
  }

  function onRemoveTag(_: string, index: number) {
    dispatch(removeTag(index));
  }

  return (
    <div className='editor-page'>
      <ContainerPage>
        <div className='col-md-10 offset-md-1 col-xs-12'>
          <LockStatusBanner message={lockMessage} disabled={lockDisabled} onForceUnlock={onForceUnlock} />
          <GenericForm
            formObject={formObject}
            disabled={submitting || lockDisabled}
            errors={errors}
            onChange={onUpdateField}
            onSubmit={onSubmit}
            submitButtonText='Publish Article'
            onAddItemToList={onAddTag}
            onRemoveListItem={onRemoveTag}
            submitDisabled={submitting || lockDisabled || disableSubmit(originalArticle, article)}
            fields={[
              buildGenericFormField({ name: 'title', placeholder: 'Article Title' }),
              buildGenericFormField({ name: 'description', placeholder: "What's this article about?", lg: false }),
              buildGenericFormField({
                name: 'body',
                placeholder: 'Write your article (in markdown)',
                fieldType: 'textarea',
                rows: 8,
                lg: false,
              }),
              buildGenericFormField({
                name: 'tag',
                placeholder: 'Enter the tag name and press enter',
                listName: 'tagList',
                fieldType: 'list',
                lg: false,
              }),
              buildGenericFormField({
                name: 'coAuthorIds',
                label: 'Select co-authors',
                placeholder: 'Select co-authors',
                fieldType: 'multiselect',
                options: coAuthors.map(({ id, username }) => ({ label: username, value: id })),
                lg: false,
              }),
            ]}
          />
        </div>
      </ContainerPage>
    </div>
  );
}

/**
 * Determines if the submit button should be disabled.
 *
 * For new articles: Requires title, description, and body to be filled.
 * For existing articles: Requires at least one change from the original state.
 *
 * @param originalArticle - Hash of original article (null for new articles)
 * @param current - Current article state in the editor
 * @returns true if submit should be disabled
 */
function disableSubmit(
  originalArticle: EditorState['originalArticle'],
  current: EditorState['article'],
): boolean {
  // New article: require non-empty, non-whitespace title, description, and body
  if (originalArticle === null) {
    const title = (current.title ?? '').trim();
    const description = (current.description ?? '').trim();
    const body = (current.body ?? '').trim();
    return !title || !description || !body;
  }

  // Existing article: disable if no changes (hashes match)
  return computeHash(current) === originalArticle;
}

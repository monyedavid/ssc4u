import { FormEvent, useEffect, useCallback } from 'react';
import { createArticle, getAllExcluding } from '../../../services/conduit';
import { store } from '../../../state/store';
import { useDispatch } from '../../../state/storeHooks';
import { ArticleEditor } from '../../ArticleEditor/ArticleEditor';
import { initializeEditor, startSubmitting, updateErrors, setCoAuthors } from '../../ArticleEditor/ArticleEditor.slice';

export function NewArticle() {
  const dispatch = useDispatch();

  useEffect(() => {
    void initialize();
  }, [dispatch]);

  const handleSubmit = useCallback(async (ev: FormEvent) => {
    ev.preventDefault();
    dispatch(startSubmitting());
    const result = await createArticle(store.getState().editor.article);

    result.match({
      err: (errors) => dispatch(updateErrors(errors)),
      ok: ({ slug }) => {
        location.hash = `#/article/${slug}`;
      },
    });
  }, [dispatch]);

  async function initialize(): Promise<void> {
    dispatch(initializeEditor());
    const currentUser = store.getState().app.user;
    if (currentUser && typeof currentUser.id === 'number') {
      try {
        const users = await getAllExcluding(currentUser.id);
        dispatch(setCoAuthors(users));
      } catch {
        dispatch(setCoAuthors([]));
      }
    } else {
      dispatch(setCoAuthors([]));
    }
  }

  return <ArticleEditor onSubmit={handleSubmit} />;
}

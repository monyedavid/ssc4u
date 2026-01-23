import { useEffect } from 'react';
import { getAllExcluding, getArticle } from '../../../../services/conduit';
import { useDispatch, useStore } from '../../../../state/storeHooks';
import { store } from '../../../../state/store';
import { initializeEditor, loadArticle, setCoAuthors } from '../../../ArticleEditor/ArticleEditor.slice';

export function useArticleLoader(slug: string | undefined): { loading: boolean } {
  const dispatch = useDispatch();
  const { loading } = useStore(({ editor }) => ({ loading: editor.loading }));

  useEffect(() => {
    if (!slug) return;

    const load = async () => {
      dispatch(initializeEditor());
      try {
        const { title, description, body, tagList, author, coAuthors } = await getArticle(slug);

        // Authorization: allow author or any assigned co-author
        const currentUser = store.getState().app.user;
        const isAuthor = author?.username === currentUser?.username;
        const isCoAuthor = (coAuthors || []).some((u) => u.username === currentUser?.username);
        if (!isAuthor && !isCoAuthor) {
          location.hash = '#/';
          return;
        }

        // Load available co-authors (exclude the author)
        if (author?.id) {
          try {
            const users = await getAllExcluding(author.id, {});
            dispatch(setCoAuthors(users));
          } catch {
            dispatch(setCoAuthors([]));
          }
        } else {
          // Defensive fallback, should not happen if every article has an author
          dispatch(setCoAuthors([]));
        }

        // Preselect assigned co-authors
        const coAuthorIds = (coAuthors || []).map((u) => u.id);
        dispatch(loadArticle({ title, description, body, tagList, coAuthorIds }));
      } catch {
        location.hash = '#/';
      }
    };

    void load();
  }, [slug, dispatch]);

  return { loading };
}

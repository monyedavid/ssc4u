import { format } from 'date-fns';
import React, { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  createComment,
  deleteArticle,
  deleteComment,
  favoriteArticle,
  followUser,
  getArticle,
  getArticleComments,
  unfavoriteArticle,
  unfollowUser,
} from '../../../services/conduit';
import { store } from '../../../state/store';
import { useStore } from '../../../state/storeHooks';
import { Article } from '../../../types/article';
import { Comment } from '../../../types/comment';
import { redirect } from '../../../types/location';
import { User } from '../../../types/user';
import { TagList } from '../../ArticlePreview/ArticlePreview';
import {
  CommentSectionState,
  initializeArticlePage,
  loadArticle,
  loadComments,
  MetaSectionState,
  startDeletingArticle,
  startSubmittingComment,
  startSubmittingFavorite,
  startSubmittingFollow,
  updateAuthor,
  updateCommentBody,
} from './ArticlePage.slice';
import settings from '../../../config/settings';

// Constants
const EDIT_BUTTON_MARGIN = '8px';

const MESSAGES = {
  NO_COMMENTS: 'No comments yet...',
  LOADING_ARTICLE: 'Loading article...',
  SIGN_IN_PROMPT: 'to add comments on this article.',
} as const;

// Helper functions

// Builds className for action buttons based on variant and state.
function getButtonClass(variant: 'primary' | 'secondary' | 'danger', outline: boolean): string {
  const base = 'btn btn-sm';
  const style = outline ? `btn-outline-${variant}` : `btn-${variant}`;
  return `${base} ${style}`;
}

function getUserRole(user: User | null, article: Article): {
  isAuthor: boolean;
  isEditor: boolean;
} {
  if (!user) {
    return { isAuthor: false, isEditor: false };
  }

  const isAuthor = user.username === article.author.username;
  const isCoAuthor = (article.coAuthors || []).some(
    (coAuthor) => coAuthor.username === user.username
  );
  const isEditor = isAuthor || isCoAuthor;

  return { isAuthor, isEditor };
}

// Reusable button components

function FollowButton({
  username,
  following,
  disabled,
  onClick,
}: {
  username: string;
  following: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={getButtonClass('secondary', !following)}
      disabled={disabled}
      onClick={onClick}
    >
      <i className='ion-plus-round'></i>
      &nbsp; {following ? `Unfollow ${username}` : `Follow ${username}`}
    </button>
  );
}

function FavoriteButton({
  favorited,
  favoritesCount,
  disabled,
  onClick,
}: {
  favorited: boolean;
  favoritesCount: number;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={getButtonClass('primary', !favorited)}
      disabled={disabled}
      onClick={onClick}
    >
      <i className='ion-heart'></i>
      &nbsp; {favorited ? 'Unfavorite Article' : 'Favorite Article'}
      <span className='counter'>({favoritesCount})</span>
    </button>
  );
}

// Component prop interfaces
export interface ArticlePageBannerProps {
  article: Article;
  metaSection: MetaSectionState;
  user: User | null;
}

export interface ArticleMetaProps {
  article: Article;
  metaSection: MetaSectionState;
  user: User | null;
}

export interface ArticleAuthorInfoProps {
  article: Article;
}

export interface NonOwnerArticleMetaActionsProps {
  article: Article;
  submittingFavorite: boolean;
  submittingFollow: boolean;
}

export interface OwnerArticleMetaActionsProps {
  article: Article;
  deletingArticle: boolean;
}

export interface EditArticleMetaActionsProps {
  article: Article;
}

export interface CommentSectionProps {
  user: User | null;
  article: Article;
  commentSection: CommentSectionState;
}

export interface CommentFormProps {
  user: User;
  commentBody: string;
  slug: string;
  submittingComment: boolean;
}

export interface ArticleCommentProps {
  comment: Comment;
  slug: string;
  index: number;
  user: User | null;
}

export function ArticlePage() {
  const { slug } = useParams<{ slug: string }>();

  const {
    articlePage: { article, commentSection, metaSection },
    app: { user },
  } = useStore(({ articlePage, app }) => ({
    articlePage,
    app,
  }));

  useEffect(() => {
    if (!slug) {
      redirect('');
      return;
    }
    onLoad(slug);
  }, [slug]);

  return article ? (
    <div className='article-page'>
      <ArticlePageBanner article={article} metaSection={metaSection} user={user} />

      <div className='container page'>
        <div className='row article-content'>
          <div className='col-md-12'>{article.body}</div>
          <TagList tagList={article.tagList} />
        </div>

        <hr />

        <div className='article-actions'>
          <ArticleMeta article={article} metaSection={metaSection} user={user} />
        </div>

        <CommentSection user={user} commentSection={commentSection} article={article} />
      </div>
    </div>
  ) : (
    <div>{MESSAGES.LOADING_ARTICLE}</div>
  );
}

async function onLoad(slug: string): Promise<void> {
  store.dispatch(initializeArticlePage());

  try {
    const article = await getArticle(slug);
    store.dispatch(loadArticle(article));

    const comments = await getArticleComments(slug);
    store.dispatch(loadComments(comments));
  } catch (error) {
    // Redirect to home page if article not found or other error
    redirect('');
  }
}

function ArticlePageBanner({ article, metaSection, user }: ArticlePageBannerProps) {
  return (
    <div className='banner'>
      <div className='container'>
        <h1>{article.title}</h1>

        <ArticleMeta article={article} metaSection={metaSection} user={user} />
      </div>
    </div>
  );
}

function ArticleMeta({
  article,
  metaSection: { submittingFavorite, submittingFollow, deletingArticle },
  user,
}: ArticleMetaProps) {
  const { isAuthor, isEditor } = getUserRole(user, article);

  return (
    <div className='article-meta'>
      <AuthorInfo article={article} />

      {isEditor && <EditArticleMetaActions article={article} />}

      {isAuthor ? (
        <AuthorMetaActions article={article} deletingArticle={deletingArticle} />
      ) : (
        <NotAuthorMetaActions
          article={article}
          submittingFavorite={submittingFavorite}
          submittingFollow={submittingFollow}
        />
      )}
    </div>
  );
}

function AuthorInfo({
  article: {
    author: { username, image },
    createdAt,
  },
}: ArticleAuthorInfoProps) {
  return (
    <>
      <Link to={`/profile/${username}`}>
        <img src={image ?? undefined} />
      </Link>
      <div className='info'>
        <Link className='author' to={`/profile/${username}`}>
          {username}
        </Link>
        <span className='date'>{format(createdAt, 'PP')}</span>
      </div>
    </>
  );
}

function NotAuthorMetaActions({
  article: {
    slug,
    favoritesCount,
    favorited,
    author: { username, following },
  },
  submittingFavorite,
  submittingFollow,
}: NonOwnerArticleMetaActionsProps) {
  return (
    <>
      <FollowButton
        username={username}
        following={following}
        disabled={submittingFollow}
        onClick={() => onFollow(username, following)}
      />
      &nbsp;
      <FavoriteButton
        favorited={favorited}
        favoritesCount={favoritesCount}
        disabled={submittingFavorite}
        onClick={() => onFavorite(slug, favorited)}
      />
    </>
  );
}

async function onFollow(username: string, following: boolean): Promise<void> {
  if (!store.getState().app.user) {
    redirect('register');
    return;
  }

  store.dispatch(startSubmittingFollow());

  const author = await (following ? unfollowUser : followUser)(username);
  store.dispatch(updateAuthor(author));
}

async function onFavorite(slug: string, favorited: boolean): Promise<void> {
  if (!store.getState().app.user) {
    redirect('register');
    return;
  }

  store.dispatch(startSubmittingFavorite());

  const article = await (favorited ? unfavoriteArticle : favoriteArticle)(slug);
  store.dispatch(loadArticle(article));
}

function AuthorMetaActions({
  article: { slug },
  deletingArticle,
}: OwnerArticleMetaActionsProps) {
  return (
    <button
      className={getButtonClass('danger', true)}
      disabled={deletingArticle}
      onClick={() => onDeleteArticle(slug)}
    >
      <i className='ion-trash-a'></i>
      &nbsp; Delete Article
    </button>
  );
}

function EditArticleMetaActions({ article: { slug } }: EditArticleMetaActionsProps) {
  return (
    <button
      className={getButtonClass('secondary', true)}
      style={{ marginRight: EDIT_BUTTON_MARGIN }}
      onClick={() => redirect(`editor/${slug}`)}
    >
      <i className='ion-edit'></i>
      &nbsp; Edit Article
    </button>
  );
}

async function onDeleteArticle(slug: string): Promise<void> {
  store.dispatch(startDeletingArticle());
  await deleteArticle(slug);
  redirect('');
}

function CommentSection({
  user,
  article,
  commentSection: { submittingComment, commentBody, comments },
}: CommentSectionProps) {
  return (
    <div className='row'>
      <div className='col-xs-12 col-md-8 offset-md-2'>
        {user ? (
          <CommentForm
            user={user}
            slug={article.slug}
            submittingComment={submittingComment}
            commentBody={commentBody}
          />
        ) : (
          <p>
            <Link to='/login'>Sign in</Link> or <Link to='/register'>sign up</Link> {MESSAGES.SIGN_IN_PROMPT}
          </p>
        )}
      </div>
      <div className='col-xs-12 col-md-8 offset-md-2'>
        {comments.length === 0 ? (
          <div>{MESSAGES.NO_COMMENTS}</div>
        ) : (
          <>
            {comments.map((comment, index) => (
              <ArticleComment key={comment.id} comment={comment} slug={article.slug} user={user} index={index} />
            ))}
          </>
        )}
      </div>
    </div>
  );
}

function CommentForm({
  user: { image },
  commentBody,
  slug,
  submittingComment,
}: CommentFormProps) {
  return (
    <form className='card comment-form' onSubmit={onPostComment(slug, commentBody)}>
      <div className='card-block'>
        <textarea
          className='form-control'
          placeholder='Write a comment...'
          rows={settings.commentTextareaRows}
          onChange={onCommentChange}
          value={commentBody}
        ></textarea>
      </div>
      <div className='card-footer'>
        <img src={image ?? undefined} className='comment-author-img' />
        <button className='btn btn-sm btn-primary' disabled={submittingComment}>
          Post Comment
        </button>
      </div>
    </form>
  );
}

function onCommentChange(ev: React.ChangeEvent<HTMLTextAreaElement>): void {
  store.dispatch(updateCommentBody(ev.target.value));
}

function onPostComment(slug: string, body: string): (ev: React.FormEvent) => Promise<void> {
  return async (ev) => {
    ev.preventDefault();

    if (!body.trim()) {
      return; // Don't submit empty comments
    }

    store.dispatch(startSubmittingComment());
    await createComment(slug, body);

    store.dispatch(loadComments(await getArticleComments(slug)));
  };
}

function ArticleComment({
  comment: {
    id,
    body,
    createdAt,
    author: { username, image },
  },
  slug,
  index,
  user,
}: ArticleCommentProps) {
  return (
    <div className='card'>
      <div className='card-block'>
        <p className='card-text'>{body}</p>
      </div>
      <div className='card-footer'>
        <Link className='comment-author' to={`/profile/${username}`}>
          <img src={image ?? undefined} className='comment-author-img' />
        </Link>
        &nbsp;
        <Link className='comment-author' to={`/profile/${username}`}>
          {username}
        </Link>
        <span className='date-posted'>{format(createdAt, 'PP')}</span>
        {user?.username === username && (
          <span className='mod-options'>
            <i
              className='ion-trash-a'
              aria-label={`Delete comment ${index + 1}`}
              onClick={() => onDeleteComment(slug, id)}
            ></i>
          </span>
        )}
      </div>
    </div>
  );
}

async function onDeleteComment(slug: string, id: number): Promise<void> {
  await deleteComment(slug, id);
  store.dispatch(loadComments(await getArticleComments(slug)));
}

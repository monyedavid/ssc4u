import { array, boolean, Decoder, number, object, string } from 'decoders';
import { Profile, profileDecoder } from './profile';

export interface CoAuthor {
  id: number;
  username: string;
}
export const coAuthorDecoder: Decoder<CoAuthor> = object({
  id: number,
  username: string,
});

export interface Article {
  slug: string;
  title: string;
  description: string;
  body: string;
  tagList: string[];
  createdAt: string;
  updatedAt: string;
  favorited: boolean;
  favoritesCount: number;
  author: Profile;
  coAuthors: CoAuthor[];
}

export const articleDecoder: Decoder<Article> = object({
  slug: string,
  title: string,
  description: string,
  body: string,
  tagList: array(string),
  createdAt: string,
  updatedAt: string,
  favorited: boolean,
  favoritesCount: number,
  author: profileDecoder,
  coAuthors: array(coAuthorDecoder),
});

export interface MultipleArticles {
  articles: Article[];
  articlesCount: number;
}

export const multipleArticlesDecoder: Decoder<MultipleArticles> = object({
  articles: array(articleDecoder),
  articlesCount: number,
});

export interface ArticleForEditor {
  title: string;
  description: string;
  body: string;
  tagList: string[];
  coAuthorIds?: number[];
}

export interface ArticleUpdatesForEditor extends ArticleForEditor {
  // occ - lock fencing version from the realtime lock
  lockVersion: number;
}

export interface ArticlesFilters {
  tag?: string;
  author?: string;
  favorited?: string;
  limit?: number;
  offset?: number;
}

export interface FeedFilters {
  limit?: number;
  offset?: number;
}

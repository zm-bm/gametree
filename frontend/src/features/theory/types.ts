type TheoryStrategy = 'equivalent-position' | 'exact-path' | 'none';

export interface GetTheoryArgs {
  nodeId: string;
}

type TheorySnippetKind = 'heading' | 'paragraph' | 'list';

export interface TheorySnippet {
  kind: TheorySnippetKind;
  level?: 2 | 3 | 4 | 5 | 6;
  text: string;
  html: string;
}

export interface TheoryLookupResult {
  requestedNodeId: string;
  sourceNodeId: string | null;
  snippets: TheorySnippet[];
  sourceTitle: string | null;
  sourceUrl: string | null;
  strategy: TheoryStrategy;
}

export type MediaWikiParseResponse = {
  parse?: {
    title?: string;
    text?: {
      '*': string;
    };
  };
  error?: {
    code?: string;
    info?: string;
  };
};

export type MediaWikiSearchResponse = {
  query?: {
    search?: Array<{
      title: string;
    }>;
  };
  error?: {
    code?: string;
    info?: string;
  };
};

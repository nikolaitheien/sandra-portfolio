export const PUBLIC_CONTENT_PATHS = ["/", "/tracks", "/contact"] as const;

const publicContentPaths = new Set<string>(PUBLIC_CONTENT_PATHS);

export function isPublicContentPath(pathname: string) {
  return publicContentPaths.has(pathname);
}

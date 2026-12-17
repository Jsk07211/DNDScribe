// Pages inside a Book choose their own backdrop:
// the Book overview sits on paper, and a chapter opens as a book.
export default function BookLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

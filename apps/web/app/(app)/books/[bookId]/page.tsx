import { Suspense } from "react";
import { BookView } from "@/components/BookView";

async function BookLoader({ params }: Pick<PageProps<"/books/[bookId]">, "params">) {
  const { bookId } = await params;
  return <BookView bookId={bookId} />;
}

export default function BookPage(props: PageProps<"/books/[bookId]">) {
  return (
    <Suspense fallback={<p className="text-ink-soft">Opening the Book…</p>}>
      <BookLoader params={props.params} />
    </Suspense>
  );
}

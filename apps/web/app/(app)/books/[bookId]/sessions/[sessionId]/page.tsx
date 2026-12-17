import { Suspense } from "react";
import { SessionView } from "@/components/SessionView";

type Props = PageProps<"/books/[bookId]/sessions/[sessionId]">;

async function SessionLoader({ params }: Pick<Props, "params">) {
  const { bookId, sessionId } = await params;
  return <SessionView bookId={bookId} sessionId={sessionId} />;
}

export default function SessionPage(props: Props) {
  return (
    <Suspense fallback={<p className="text-ink-soft">Turning to the page…</p>}>
      <SessionLoader params={props.params} />
    </Suspense>
  );
}

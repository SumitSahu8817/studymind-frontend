export function NotebookGridSkeleton({ count = 3 }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading notebooks">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="sm-surface-1 flex h-44 flex-col justify-between rounded-2xl p-5"
        >
          <div>
            <div className="flex items-center gap-3">
              <div className="sm-skeleton h-9 w-9 rounded-xl" />
              <div className="sm-skeleton h-5 w-2/3 rounded-md" />
            </div>
            <div className="sm-skeleton mt-4 h-3.5 w-full rounded-md" />
            <div className="sm-skeleton mt-2 h-3.5 w-3/4 rounded-md" />
          </div>
          <div className="flex items-center justify-between border-t border-slate-200/60 pt-3 dark:border-slate-800">
            <div className="sm-skeleton h-3 w-16 rounded-md" />
            <div className="sm-skeleton h-3 w-14 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ChatThreadSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading chat messages">
      <div className="flex justify-end">
        <div className="sm-skeleton h-12 w-2/3 max-w-md rounded-2xl" />
      </div>
      <div className="flex items-start gap-3">
        <div className="sm-skeleton h-8 w-8 shrink-0 rounded-lg" />
        <div className="sm-surface-2 w-3/4 max-w-xl space-y-2.5 rounded-2xl p-4">
          <div className="sm-skeleton h-3.5 w-4/5 rounded-md" />
          <div className="sm-skeleton h-3.5 w-full rounded-md" />
          <div className="sm-skeleton h-3.5 w-2/3 rounded-md" />
        </div>
      </div>
      <div className="flex justify-end">
        <div className="sm-skeleton h-10 w-1/2 max-w-sm rounded-2xl" />
      </div>
    </div>
  );
}

export function ChatAnswerSkeleton({ label = 'Searching your notes...' }) {
  return (
    <div className="space-y-2.5 py-1" aria-busy="true" aria-label="Generating AI answer">
      <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">{label}</p>
      <div className="sm-skeleton h-3.5 w-64 max-w-full rounded-md" />
      <div className="sm-skeleton h-3.5 w-52 max-w-full rounded-md" />
      <div className="sm-skeleton h-3.5 w-40 max-w-full rounded-md" />
    </div>
  );
}

export function CheatSheetSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading cheat sheet">
      <div className="sm-surface-1 rounded-2xl p-5">
        <div className="sm-skeleton h-5 w-40 rounded-md" />
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {[1, 2].map((i) => (
            <div key={i} className="sm-surface-2 space-y-2.5 rounded-xl p-4">
              <div className="sm-skeleton h-4 w-1/2 rounded-md" />
              <div className="sm-skeleton h-10 w-full rounded-lg" />
              <div className="sm-skeleton h-3 w-3/4 rounded-md" />
            </div>
          ))}
        </div>
      </div>
      <div className="sm-surface-1 space-y-3 rounded-2xl p-5">
        <div className="sm-skeleton h-5 w-44 rounded-md" />
        <div className="sm-skeleton h-12 w-full rounded-xl" />
        <div className="sm-skeleton h-12 w-full rounded-xl" />
      </div>
    </div>
  );
}

export function FlashcardSkeleton() {
  return (
    <div className="mx-auto max-w-2xl space-y-5" aria-busy="true" aria-label="Loading flashcards">
      <div className="sm-surface-1 flex min-h-[280px] flex-col justify-between rounded-3xl p-8">
        <div className="flex justify-between">
          <div className="sm-skeleton h-3.5 w-28 rounded-md" />
          <div className="sm-skeleton h-5 w-24 rounded-full" />
        </div>
        <div className="mx-auto w-3/4 space-y-3">
          <div className="sm-skeleton h-5 w-full rounded-md" />
          <div className="sm-skeleton mx-auto h-5 w-2/3 rounded-md" />
        </div>
        <div className="flex justify-between">
          <div className="sm-skeleton h-3.5 w-20 rounded-md" />
          <div className="sm-skeleton h-5 w-36 rounded-md" />
        </div>
      </div>
      <div className="flex justify-between">
        <div className="sm-skeleton h-9 w-28 rounded-xl" />
        <div className="sm-skeleton h-9 w-24 rounded-xl" />
      </div>
    </div>
  );
}

export function QuizSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading quiz">
      <div className="sm-skeleton h-10 w-full rounded-xl" />
      {[1, 2, 3].map((idx) => (
        <div key={idx} className="sm-surface-1 space-y-3 rounded-2xl p-5">
          <div className="flex justify-between">
            <div className="sm-skeleton h-3.5 w-24 rounded-md" />
            <div className="sm-skeleton h-5 w-28 rounded-full" />
          </div>
          <div className="sm-skeleton h-5 w-4/5 rounded-md" />
          <div className="space-y-2 pt-2">
            {[1, 2, 3, 4].map((o) => (
              <div key={o} className="sm-skeleton h-11 w-full rounded-xl" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function SourcesSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading sources">
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex items-center justify-between py-2">
          <div className="flex items-center gap-3">
            <div className="sm-skeleton h-6 w-12 rounded-md" />
            <div className="sm-skeleton h-4 w-48 rounded-md" />
          </div>
          <div className="sm-skeleton h-4 w-16 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export function ChunkInspectorSkeleton() {
  return (
    <div className="space-y-3 py-2" aria-busy="true" aria-label="Loading source passage">
      <div className="sm-skeleton h-4 w-3/4 rounded-md" />
      <div className="sm-skeleton h-4 w-full rounded-md" />
      <div className="sm-skeleton h-4 w-11/12 rounded-md" />
      <div className="sm-skeleton h-4 w-5/6 rounded-md" />
      <div className="sm-skeleton h-4 w-2/3 rounded-md" />
    </div>
  );
}

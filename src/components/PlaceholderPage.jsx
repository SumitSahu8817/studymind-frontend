import { Link } from 'react-router-dom';

function PlaceholderPage({ title, phase, description }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <span className="inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
        {phase}
      </span>
      <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">{title}</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{description}</p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        Back to Home
      </Link>
    </div>
  );
}

export default PlaceholderPage;

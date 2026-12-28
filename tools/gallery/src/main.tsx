import '@ws/ui/base.css';
import '@ws/ui/reading.css';
import { ToastProvider } from '@ws/ui/components';
import { StrictMode, useEffect, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import css from './gallery.module.css';
import { GROUPS, PAGES } from './story';

const subscribe = (done: () => void) => {
  window.addEventListener('hashchange', done);
  return () => {
    window.removeEventListener('hashchange', done);
  };
};

function Gallery() {
  const id = useSyncExternalStore(subscribe, () => window.location.hash.slice(2));
  const page = PAGES.find((p) => p.id === id) ?? PAGES[0];
  useEffect(() => {
    if (page) document.title = `${page.title} · Design System de worldSim2`;
    window.scrollTo(0, 0);
  }, [page]);
  if (!page) return null;
  if (page.full) return <>{page.full}</>;
  return (
    <div className={css['gallery']}>
      <nav aria-label="Páginas" className={css['nav']}>
        <p className={css['brand']}>
          worldSim2 <span>Design System</span>
        </p>
        {GROUPS.map((group) => (
          <div key={group}>
            <p className={css['group']}>{group}</p>
            <ul>
              {PAGES.filter((p) => p.group === group).map((p) => (
                <li key={p.id}>
                  <a href={`#/${p.id}`} aria-current={p === page ? 'page' : undefined}>
                    {p.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <main className={css['main']}>
        <h1>{page.title}</h1>
        <p className={css['note']}>{page.note}</p>
        {page.stories?.map((s) => (
          <section key={s.name} className={css['story']}>
            <h2>{s.name}</h2>
            <div>{s.view}</div>
          </section>
        ))}
      </main>
    </div>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('falta #root');
createRoot(root).render(
  <StrictMode>
    <ToastProvider closeLabel="Cerrar aviso">
      <Gallery />
    </ToastProvider>
  </StrictMode>,
);

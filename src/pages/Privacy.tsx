import { CookieChoice } from '../components/CookieChoice'
import { Logo } from '../components/Logo'
import { PRIVACY } from '../config/privacy'

// Fragment J
export function Privacy() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-8 sm:py-14">
      <Logo />
      <h1 className="mt-10 text-4xl sm:text-5xl">{PRIVACY.title}</h1>
      <p className="mt-4 rounded-2xl bg-salmon px-4 py-3 text-sm font-medium">{PRIVACY.draft}</p>
      {PRIVACY.sections.map((s) => (
        <section key={s.h} className="mt-9">
          <h2 className="text-2xl">{s.h}</h2>
          {s.p.map((t) => <p key={t} className="mt-3 text-muted">{t}</p>)}
          {'list' in s && <ul className="mt-3 list-disc pl-5 text-muted">{s.list.map((t) => <li key={t}>{t}</li>)}</ul>}
          {'after' in s && s.after.map((t) => <p key={t} className="mt-3 text-muted">{t}</p>)}
          {'control' in s && <CookieChoice />}
        </section>
      ))}
    </main>
  )
}

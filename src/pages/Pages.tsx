import { CallButton } from '@/app/CallButton'
import { ThemeSwitcher } from '@/app/ThemeSwitcher'
import { BrandMark } from '@/components/BrandMark'
import { topic } from '@/topic'
import { pages, type Section } from './content'

const link = 'underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring'

type ShellProps = { title: string; lead: string; eyebrow: string; hero?: boolean; children: React.ReactNode }

function Shell({ title, lead, eyebrow, hero, children }: ShellProps) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-background px-4 py-2">
        <a href="/" className="flex items-center gap-2 font-display text-2xl font-bold">
          <BrandMark className="size-8" />
          {topic.name}
        </a>
        <div className="flex gap-2">
          <CallButton />
          <ThemeSwitcher />
        </div>
      </header>
      <main className="flex flex-1 flex-col gap-6 px-4 py-4">
        <div className="flex flex-col gap-2">
          {hero && <BrandMark className="mb-2 size-24" />}
          <p className="meta text-accent-text">{eyebrow}</p>
          <h1 className="font-display text-4xl leading-tight font-bold">{title}</h1>
          <p className="text-xl italic">{lead}</p>
        </div>
        {children}
      </main>
      <footer className="meta flex flex-col gap-2 px-4 py-4 text-center">
        <nav className="flex flex-wrap justify-center gap-x-5 gap-y-2">
          <a className={link} href="/">
            {pages.nav.app}
          </a>
          <a className={link} href="/about">
            {pages.nav.about}
          </a>
          <a className={link} href="/video">
            {pages.nav.video}
          </a>
        </nav>
        <p>{topic.footer}</p>
        <p>
          <strong className="text-foreground">{topic.poweredBy}</strong>
          <br />
          {topic.builtAt}
        </p>
      </footer>
    </div>
  )
}

function Sections({ sections }: { sections: Section[] }) {
  return sections.map((section) => (
    <section
      key={section.heading}
      className="flex flex-col gap-3 rounded-md border border-outline bg-card p-4 text-card-foreground shadow-card"
    >
      <h2 className="font-display text-2xl font-bold">{section.heading}</h2>
      {section.body?.map((text) => <p key={text}>{text}</p>)}
      {section.list && (
        <ul className="flex list-disc flex-col gap-2 pl-5">
          {section.list.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {section.ordered && (
        <ol className="flex list-decimal flex-col gap-2 pl-5">
          {section.ordered.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      )}
    </section>
  ))
}

/** The demo is a vertical YouTube Short, so the frame is 9:16. */
function Video() {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="aspect-[9/16] w-full max-w-xs overflow-hidden rounded-md border border-outline bg-card shadow-card">
        <iframe
          className="size-full"
          src={`https://www.youtube-nocookie.com/embed/${pages.videoId}`}
          title={pages.video.videoTitle}
          loading="lazy"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
      <a className={link} href={`https://www.youtube.com/shorts/${pages.videoId}`} target="_blank" rel="noreferrer">
        {pages.video.watchOnYouTube}
      </a>
    </div>
  )
}

export function VideoPage() {
  return (
    <Shell title={pages.video.title} lead={pages.video.lead} eyebrow={pages.video.eyebrow}>
      <Video />
      <Sections sections={pages.video.sections} />
    </Shell>
  )
}

export function AboutPage() {
  return (
    <Shell title={pages.about.title} lead={pages.about.lead} eyebrow={pages.about.eyebrow} hero>
      <Sections sections={pages.about.sections} />
      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl font-bold">{pages.nav.video}</h2>
        <Video />
      </section>
    </Shell>
  )
}

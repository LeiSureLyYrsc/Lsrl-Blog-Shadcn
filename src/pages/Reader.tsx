import { useEffect, useState } from 'react'
import { APP_CONFIG as site, type sections } from '@/config'
import { MarkdownView, type Heading } from '@/components/common/MarkdownView'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { useI18n } from '@/i18n'
import { posts, postUrl, type Page } from '@/lib/blog'
import { cn } from '@/lib/utils'
import friends from '@/friends.json'
import sponsors from '@/donate.json'
import { PostInfo, PostTags } from './Index'

function Portrait({ name, avatar }: { name: string; avatar: string }) {
  return (
    <Avatar size="lg">
      <AvatarImage src={avatar.replace(/^http:/, 'https:')} alt="" referrerPolicy="no-referrer" />
      <AvatarFallback>{name[0]}</AvatarFallback>
    </Avatar>
  )
}

function Section({ section, markdown }: { section: typeof sections[number]; markdown: string }) {
  const { t } = useI18n()
  return (
    <article lang="zh-CN" className="mx-auto flex max-w-3xl flex-col gap-8">
      <h1 className="text-3xl font-semibold tracking-tight">{t(section)}</h1>
      {section === 'friends' && friends.map(group => (
        <section key={group.title} className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">{group.title}</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {group.links.map(friend => (
              <a href={friend.url} target="_blank" rel="noreferrer" key={friend.url} className="flex items-center gap-3 rounded-lg p-3 hover:bg-muted">
                <Portrait {...friend} />
                <div className="min-w-0">
                  <div className="font-medium">{friend.name}</div>
                  <p className="text-sm text-muted-foreground">{friend.description}</p>
                </div>
              </a>
            ))}
          </div>
        </section>
      ))}
      <MarkdownView markdown={markdown} />
      {section === 'donate' && sponsors.length > 0 && (
        <section>
          <h2 className="mb-4 text-xl font-semibold">{t('sponsors')}</h2>
          <ul className="flex flex-wrap gap-6">
            {sponsors.map(person => <li className="flex items-center gap-2" key={person.name}><Portrait {...person} />{person.name}</li>)}
          </ul>
        </section>
      )}
    </article>
  )
}

function Contents({ headings }: { headings: Heading[] }) {
  const { t } = useI18n()
  const [active, setActive] = useState('')
  useEffect(() => {
    const elements = headings.map(h => document.getElementById(h.id))
    function update() {
      const current = elements.filter(el => el && el.getBoundingClientRect().top <= 120).at(-1)
      setActive(current?.id ?? headings[0]?.id ?? '')
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [headings])
  if (!headings.length) return null
  const links = (
    <nav aria-label={t('toc')} className="mt-3 flex max-h-[70vh] flex-col gap-1 overflow-y-auto p-1 text-sm">
      {headings.map(item => (
        <a key={item.id} href={`#${item.id}`} aria-current={active === item.id ? 'location' : undefined}
          className={cn('py-1 text-muted-foreground hover:text-foreground', item.depth > 2 && 'pl-4', active === item.id && 'font-medium text-foreground')}
        >{item.text}</a>
      ))}
    </nav>
  )
  return (
    <>
      <aside className="absolute top-0 left-full hidden h-full w-56 pl-9 xl:block">
        <div className="sticky top-22"><h2 className="text-sm font-semibold">{t('toc')}</h2>{links}</div>
      </aside>
      <details className="xl:hidden"><summary className="font-medium">{t('toc')}</summary>{links}</details>
    </>
  )
}

type ReaderProps = { page: Extract<Page, { kind: 'post' | 'section' }>; markdown: string }
export function Reader({ page, markdown }: ReaderProps) {
  const { t } = useI18n()
  const [headings, setHeadings] = useState<Heading[]>([])
  if (page.kind === 'section') return <Section section={page.section} markdown={markdown} />
  const { post, index } = page
  return (
    <article lang="zh-CN" className="relative mx-auto flex max-w-[min(100%,46rem)] flex-col gap-6 xl:max-w-[min(46rem,100%-28rem)]">
      <h1 className="text-3xl leading-snug font-semibold tracking-tight text-pretty sm:text-4xl">{post.title}</h1>
      <PostInfo post={post} full />
      <PostTags post={post} />
      {post.image && <img className="w-full rounded-lg" src={post.image} alt="" />}
      <Separator />
      <Contents headings={headings} />
      <MarkdownView markdown={markdown} onHeadings={setHeadings} />
      <Separator />
      <div className="flex flex-wrap justify-between gap-3 text-sm text-muted-foreground">
        <a href="/about/">© {site.author}</a>
        <a className="underline underline-offset-4" href={site.licenseUrl} rel="license">{site.license}</a>
      </div>
      <nav className="grid gap-6 sm:grid-cols-2">
        {([['prev', posts[index + 1]], ['next', posts[index - 1]]] as const).map(([key, adjacent]) => adjacent && (
          <a key={key} className={cn('group flex flex-col gap-1', key === 'next' && 'sm:col-start-2 sm:text-right')} href={postUrl(adjacent)}>
            <span className="text-sm text-muted-foreground">{t(key)}</span>
            <span className="font-medium underline-offset-4 group-hover:underline">{adjacent.title}</span>
          </a>
        ))}
      </nav>
    </article>
  )
}

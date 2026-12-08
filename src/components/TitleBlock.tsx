import { Fragment, useLayoutEffect, useRef } from 'react'

/**
 * The app's title on two lines, set as a block: the shorter line's letters are spread out until it is
 * as wide as the longer one. Measured again once the fonts load and whenever the title's size changes
 * (the type is smaller on narrow phones), and for each language's title.
 */
export function TitleBlock({ title }: { title: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  const [first, ...rest] = title.split(' ')
  const lines = rest.length > 0 ? [first, rest.join(' ')] : [first]

  useLayoutEffect(() => {
    const heading = ref.current
    if (!heading) return
    const fit = () => {
      const spans = [...heading.querySelectorAll('span')]
      for (const span of spans) {
        span.style.letterSpacing = ''
        span.style.marginRight = ''
      }
      const widths = spans.map((span) => span.getBoundingClientRect().width)
      const widest = Math.max(...widths)
      spans.forEach((span, i) => {
        const gaps = (span.textContent ?? '').length - 1
        const extra = (widest - widths[i]) / gaps
        if (gaps < 1 || !(extra > 0.1)) return
        // Letter spacing follows every letter, the last one too: the margin takes that last bit back.
        span.style.letterSpacing = `calc(0.01em + ${extra}px)`
        span.style.marginRight = `${-extra}px`
      })
    }
    fit()
    let live = true
    void document.fonts?.ready.then(() => live && fit())
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => fit())
    observer?.observe(heading)
    return () => {
      live = false
      observer?.disconnect()
    }
  }, [title])

  // Less padding on the right than the left: the help button beside it pads its icon, and the space
  // you see on each side, from the play button to the letters and from them to the "?", comes out equal.
  return (
    <h1
      ref={ref}
      className="flex shrink-0 flex-col items-start pr-0 pl-1.5 font-stencil max-[390px]:pr-0.5 text-2xl leading-[0.9] font-extrabold tracking-[0.01em] whitespace-nowrap text-ink max-[400px]:text-xl"
    >
      {/* The space between the words keeps the heading's text whole; in the column it takes no room. */}
      {lines.map((line, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <span>{line}</span>
        </Fragment>
      ))}
    </h1>
  )
}

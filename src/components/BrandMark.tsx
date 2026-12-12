/** The peach mark from public/favicon.svg (see DESIGN.md, Brand mark). Decorative: the name always sits beside it. */
export function BrandMark({ className }: { className?: string }) {
  return <img src="/favicon.svg" alt="" aria-hidden="true" className={className} />
}

import { Fragment } from 'react'

const fractions: Record<string, [string, string]> = {
  '⅛': ['1', '8'],
  '¼': ['1', '4'],
  '⅜': ['3', '8'],
  '½': ['1', '2'],
  '⅝': ['5', '8'],
  '¾': ['3', '4'],
  '⅞': ['7', '8'],
}

export function Fractions({ children }: { children: string }) {
  return children.split(/([⅛¼⅜½⅝¾⅞])/).map((part, index) => {
    const fraction = fractions[part]
    if (!fraction) return <Fragment key={index}>{part}</Fragment>
    return (
      <span key={index} className="diagonal-fractions">
        <span aria-hidden="true">{fraction.join('⁄')}</span>
        <span className="sr-only">{part}</span>
      </span>
    )
  })
}

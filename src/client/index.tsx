import { createElement, useSyncExternalStore, type ReactElement } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import { OwlStatusCard } from './OwlStatusCard.js'
import { OWL_STATUS_CARD_CSS } from './styles.js'
import { en, NS, zh, type OwlLocaleKey } from './locales.js'

export * from './OwlStatusCard.js'
export * from '../types.js'

interface ClientSlotsLike {
  inject(slotName: string, factory: () => () => void): () => void
  register(
    options: Record<string, unknown>,
    component: (props: Record<string, unknown>) => ReactElement | null,
  ): () => void
}

interface ClientContextLike {
  readonly locale?: {
    register(ns: string, locale: string, dictionary: Record<string, string>): () => void
    bind(ns: string): (key: string) => string
    subscribe(listener: () => void): () => void
    getSnapshot(): { active: string }
  }
  readonly slots?: ClientSlotsLike
  effect(fn: () => (() => void) | void, label?: string): void
}

export const inject = ['slots', 'locale']

export function apply(ctx: Context): void {
  const client = ctx as unknown as ClientContextLike
  const slots = client.slots
  if (!slots || !client.locale) {
    return
  }
  const locale = client.locale
  client.effect(() => locale.register(NS, 'en', en), 'dsh-connector-owl: English copy')
  client.effect(() => locale.register(NS, 'zh', zh), 'dsh-connector-owl: Chinese copy')

  const LocalizedCard = (): ReactElement => {
    useSyncExternalStore((listener) => locale.subscribe(listener), () => locale.getSnapshot().active, () => locale.getSnapshot().active)
    const bound = locale.bind(NS)
    const t = (key: OwlLocaleKey, values?: Record<string, string | number>): string => {
      let value = bound(key)
      for (const [name, replacement] of Object.entries(values ?? {})) value = value.replaceAll(`{${name}}`, String(replacement))
      return value
    }
    return createElement(OwlStatusCard, { t })
  }

  if (typeof document !== 'undefined') {
    client.effect(() => {
      const styleEl = document.createElement('style')
      styleEl.dataset.plugin = '@ai-workspace-lab/dsh-connector-owl'
      styleEl.textContent = OWL_STATUS_CARD_CSS
      document.head.appendChild(styleEl)
      return () => {
        styleEl.remove()
      }
    }, 'dsh-connector-owl: stylesheet')
  }

  slots.inject('bot-team.status-cards', () =>
    slots.register(
      {
        name: 'bot-team.status-cards',
        id: 'connector-owl-status',
        order: 20,
      },
      LocalizedCard,
    ),
  )
}

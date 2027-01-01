import type { ReactNode } from 'react'
import { Group, Stack, Text, Title } from '@mantine/core'
import { InfoTip } from './InfoTip'

interface SectionHeaderProps {
  title: ReactNode
  /** One plain sentence, always visible. */
  description?: ReactNode
  /** The rest of the explanation, behind an ⓘ. */
  tip?: ReactNode
  /** A tag beside the title: a state or a count. */
  badge?: ReactNode
  /** Buttons or a link at the right. */
  action?: ReactNode
  icon?: ReactNode
  /** 4 for a card or a section (the default), 5 for a part of one. */
  order?: 4 | 5
}

/** The head of a card or a section: title, one sentence, and what to do. */
export function SectionHeader({ title, description, tip, badge, action, icon, order = 4 }: SectionHeaderProps) {
  return (
    <Group justify="space-between" align="flex-start" gap="sm">
      <Stack gap={4} className="section-header-text">
        <Group gap="xs">
          {icon}
          <Title order={order}>{title}</Title>
          {tip && <InfoTip label={typeof title === 'string' ? `More about ${title}` : undefined}>{tip}</InfoTip>}
          {badge}
        </Group>
        {description && <Text size="sm" c="dimmed" maw={720}>{description}</Text>}
      </Stack>
      {action}
    </Group>
  )
}

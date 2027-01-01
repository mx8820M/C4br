import { Group, Title, Text, Stack } from '@mantine/core'

interface PageHeaderProps {
  title: string
  description?: React.ReactNode
  action?: React.ReactNode
  /** Beside the title: C4ext's "?" link to the page's Docs chapter. */
  help?: React.ReactNode
}

/** The page's title. The space below it is the page's own `<Stack gap="lg">`. */
export function PageHeader({ title, description, action, help }: PageHeaderProps) {
  return (
    <Group justify="space-between" align="flex-start" gap="sm">
      <Stack gap={4} className="section-header-text">
        <Group gap="xs" align="center" wrap="nowrap">
          <Title order={2}>{title}</Title>
          {help}
        </Group>
        {description && <Text c="dimmed" size="sm" maw={720}>{description}</Text>}
      </Stack>
      {action}
    </Group>
  )
}

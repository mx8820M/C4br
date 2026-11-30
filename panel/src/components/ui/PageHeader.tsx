import { Group, Title, Text, Stack } from '@mantine/core'

interface PageHeaderProps {
  title: string
  description?: React.ReactNode
  action?: React.ReactNode
}

export function PageHeader({ title, description, action }: PageHeaderProps) {
  return (
    <Group justify="space-between" align="flex-start" mb="xl">
      <Stack gap={4}>
        <Title order={2}>{title}</Title>
        {description && <Text c="dimmed" size="sm">{description}</Text>}
      </Stack>
      {action}
    </Group>
  )
}

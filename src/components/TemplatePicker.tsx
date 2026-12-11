import { LIST_TEMPLATES, type ListTemplate } from '@/lib/listTemplates'
import { TileGrid, TileSheet, Tile, useCloseTileSheet } from '@/components/ListTiles'

/** Choose what kind of list to start: a recipe, Christmas, back to school… */
export function TemplatePicker({
  open,
  onClose,
  onPick,
}: {
  open: boolean
  onClose: () => void
  onPick: (template: ListTemplate) => void
}) {
  return (
    <TileSheet
      open={open}
      onClose={onClose}
      title="New list"
      subtitle="Pick a starting point. Everything on it also shows on your main list."
    >
      <Templates onPick={onPick} />
    </TileSheet>
  )
}

function Templates({ onPick }: { onPick: (template: ListTemplate) => void }) {
  const close = useCloseTileSheet()
  return (
    <TileGrid label="List types">
      {LIST_TEMPLATES.map((template) => (
        <Tile
          key={template.id}
          tone={template.tone}
          emoji={template.emoji}
          title={template.name}
          meta={template.blurb}
          onClick={() => {
            close()
            onPick(template)
          }}
        />
      ))}
    </TileGrid>
  )
}

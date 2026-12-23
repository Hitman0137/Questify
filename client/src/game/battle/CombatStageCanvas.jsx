import GameCanvas from '../engine/GameCanvas'

/**
 * Reusable pixel-art combat stage wrapper around GameCanvas.
 */
export default function CombatStageCanvas({
  onUpdate,
  onRender,
  ariaLabel = 'Battle stage',
  className = '',
  fillWidth = false,
  fillContainer = false,
}) {
  return (
    <GameCanvas
      onUpdate={onUpdate}
      onRender={onRender}
      ariaLabel={ariaLabel}
      className={className}
      fillWidth={fillWidth}
      fillContainer={fillContainer}
    />
  )
}
